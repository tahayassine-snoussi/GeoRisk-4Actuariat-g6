import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RiskApi } from '@core/api/risk.api';
import { CoveredZone, TUNISIA_BOUNDS } from '@core/data/tunisia-zones';
import { RiskZone, ZoneDraft } from '@core/models';
import { LocationPicker, MapPoint } from '@shared/ui/location-picker/location-picker';
import { zoneErrorMessage } from './risk-zone.helpers';

export interface ZoneFormData {
  /** Zone to edit; absent to create one. */
  zone?: RiskZone;
  /** Drawn on the map, to avoid creating a zone on top of another one. */
  others: readonly RiskZone[];
}

/** Creation / edition of a zone. MS5 computes the score. Closes with the saved zone. */
@Component({
  selector: 'app-zone-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    LocationPicker,
  ],
  template: `
    <h2 mat-dialog-title>{{ zone ? 'Modifier ' + zone.name : 'Ajouter une zone' }}</h2>
    <mat-dialog-content>
      <form id="zone-form" class="grid" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <mat-form-field class="full">
          <mat-label>Nom de la zone</mat-label>
          <input matInput formControlName="name" maxlength="100" />
          <mat-error>Donnez un nom à la zone.</mat-error>
        </mat-form-field>

        <div class="full">
          <p class="hint">Cliquez sur la carte pour placer le centre de la zone.</p>
          <app-location-picker
            height="260px"
            ariaLabel="Carte pour placer le centre de la zone"
            [lat]="value().center_lat ?? null"
            [lon]="value().center_lon ?? null"
            [zones]="covered"
            [showChips]="false"
            (picked)="place($event)"
          />
        </div>

        <mat-form-field>
          <mat-label>Latitude</mat-label>
          <input matInput type="number" step="any" formControlName="center_lat" />
          <mat-error>Entre {{ bounds.south }} et {{ bounds.north }}.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Longitude</mat-label>
          <input matInput type="number" step="any" formControlName="center_lon" />
          <mat-error>Entre {{ bounds.west }} et {{ bounds.east }}.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Altitude</mat-label>
          <input matInput type="number" step="any" formControlName="altitude_m" />
          <span matTextSuffix>&nbsp;m</span>
          <mat-error>Entre 0 et 1600 m.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Distance au cours d'eau</mat-label>
          <input matInput type="number" step="any" min="0" formControlName="river_distance_km" />
          <span matTextSuffix>&nbsp;km</span>
          <mat-error>Entre 0 et 200 km.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Crues passées</mat-label>
          <input matInput type="number" step="1" min="0" formControlName="past_flood_count" />
          <mat-error>Un nombre entier, de 0 à 100.</mat-error>
        </mat-form-field>
      </form>

      <p class="hint">
        Le score est calculé par MS5 avec l'altitude, la distance au cours d'eau et les crues. S'il
        change, la prime des nouveaux devis change aussi.
        @if (zone) {
          Déplacer le centre ne change pas la zone des logements déjà enregistrés.
        }
      </p>
      @if (error(); as message) {
        <p class="alert" role="alert">{{ message }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="dialog-actions">
      <button mat-button type="button" mat-dialog-close [disabled]="saving()">Annuler</button>
      <button
        mat-flat-button
        class="gr-btn-accent"
        type="submit"
        form="zone-form"
        [disabled]="saving()"
      >
        {{ saving() ? 'Enregistrement…' : 'Enregistrer' }}
      </button>
    </mat-dialog-actions>
  `,
  styleUrl: './zone-dialogs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneFormDialog {
  private readonly api = inject(RiskApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ref = inject<MatDialogRef<ZoneFormDialog, RiskZone>>(MatDialogRef);
  private readonly data = inject<ZoneFormData>(MAT_DIALOG_DATA);

  protected readonly zone = this.data.zone;
  protected readonly bounds = TUNISIA_BOUNDS;
  protected readonly covered: CoveredZone[] = this.data.others.map((z) => ({
    id: z.id,
    name: z.name,
    lat: z.center_lat,
    lon: z.center_lon,
    altitudeM: z.altitude_m,
  }));

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: [this.zone?.name ?? '', [Validators.required, Validators.pattern(/\S/)]],
    center_lat: this.number(this.zone?.center_lat, TUNISIA_BOUNDS.south, TUNISIA_BOUNDS.north),
    center_lon: this.number(this.zone?.center_lon, TUNISIA_BOUNDS.west, TUNISIA_BOUNDS.east),
    altitude_m: this.number(this.zone?.altitude_m, 0, 1600),
    river_distance_km: this.number(this.zone?.river_distance_km, 0, 200),
    past_flood_count: this.number(this.zone?.past_flood_count ?? 0, 0, 100, true),
  });

  /** For the map: the pin follows the typed coordinates. */
  protected readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  protected place({ lat, lon }: MapPoint): void {
    this.form.patchValue({ center_lat: round(lat), center_lon: round(lon) });
  }

  protected submit(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    // The validators guarantee that no number is null here.
    const draft = { ...raw, name: raw.name.trim() } as ZoneDraft;
    this.error.set(null);
    this.saving.set(true);
    this.ref.disableClose = true;
    const request = this.zone
      ? this.api.updateZone(this.zone.id, draft)
      : this.api.createZone(draft);
    request.subscribe({
      next: (saved) => this.ref.close(saved),
      error: (err: unknown) => {
        this.saving.set(false);
        this.ref.disableClose = false;
        this.error.set(zoneErrorMessage(err));
      },
    });
  }

  private number(initial: number | undefined, min: number, max: number, integer = false) {
    return this.fb.control<number | null>(initial ?? null, [
      Validators.required,
      Validators.min(min),
      Validators.max(max),
      ...(integer ? [Validators.pattern(/^\d+$/)] : []),
    ]);
  }
}

/** About 10 m: precise enough for the centre of a zone. */
function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
