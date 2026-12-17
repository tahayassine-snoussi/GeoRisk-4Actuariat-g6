import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PropertyApi } from '@core/api/property.api';
import { Propriete, ProprieteDraft, TypeLogement } from '@core/models';
import { TUNISIA_BOUNDS, nearestZone } from '@core/data/tunisia-zones';
import { ZonesStore } from '@core/data/zones.store';
import { errorMessage } from '@shared/forms/form-validation';
import { LocationPicker, MapPoint } from '@shared/ui/location-picker/location-picker';
import { TYPE_OPTIONS, VALEUR_MAX, VALEUR_MIN, httpMessage } from './property.helpers';

export interface PropertyFormData {
  /** null = creation, otherwise the property being edited. */
  propriete: Propriete | null;
}

const integer = (control: AbstractControl): ValidationErrors | null => {
  const v = control.value as number | null;
  return v === null || v === undefined || Number.isInteger(v) ? null : { integer: true };
};

/** Create / edit form of a property. It calls the API itself and closes with the saved property. */
@Component({
  selector: 'app-property-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    LocationPicker,
    DecimalPipe,
  ],
  templateUrl: './property-form.dialog.html',
  styleUrl: './property-form.dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertyFormDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(PropertyApi);
  private readonly ref = inject<MatDialogRef<PropertyFormDialog, Propriete>>(MatDialogRef);
  private readonly data = inject<PropertyFormData>(MAT_DIALOG_DATA);
  private readonly zonesStore = inject(ZonesStore);

  protected readonly editing = this.data.propriete;
  protected readonly typeOptions = TYPE_OPTIONS;
  protected readonly valeurMin = VALEUR_MIN;
  protected readonly valeurMax = VALEUR_MAX;
  protected readonly currentYear = new Date().getFullYear();

  /** Zones of the map: from MS5 when reachable, otherwise the static backup list. */
  protected readonly zones = this.zonesStore.zones;
  /** 'ms5' or 'backup' (to show a hint when MS5 is unreachable). */
  protected readonly zonesSource = this.zonesStore.source;

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    type: this.fb.control<TypeLogement>(this.editing?.type ?? 'APPARTEMENT'),
    adresse: [this.editing?.adresse ?? '', [Validators.required, Validators.maxLength(200)]],
    ville: [this.editing?.ville ?? '', [Validators.required, Validators.maxLength(80)]],
    surfaceM2: this.fb.control<number | null>(this.editing?.surfaceM2 ?? null, [
      Validators.required,
      Validators.min(9),
      Validators.max(5000),
    ]),
    anneeConstruction: this.fb.control<number | null>(this.editing?.anneeConstruction ?? null, [
      Validators.min(1800),
      Validators.max(this.currentYear),
      integer,
    ]),
    etage: this.fb.control<number | null>(this.editing?.etage ?? null, [
      Validators.min(0),
      Validators.max(60),
      integer,
    ]),
    valeur: this.fb.control<number | null>(this.editing?.valeur ?? null, [
      Validators.required,
      Validators.min(VALEUR_MIN),
      Validators.max(VALEUR_MAX),
    ]),
    latitude: this.fb.control<number | null>(this.coord(this.editing?.latitude), [
      Validators.required,
      Validators.min(TUNISIA_BOUNDS.south),
      Validators.max(TUNISIA_BOUNDS.north),
    ]),
    longitude: this.fb.control<number | null>(this.coord(this.editing?.longitude), [
      Validators.required,
      Validators.min(TUNISIA_BOUNDS.west),
      Validators.max(TUNISIA_BOUNDS.east),
    ]),
  });

  /** Signal copy of the selected type: the floor field only exists for apartments. */
  protected readonly type = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });

  protected readonly latitude = toSignal(this.form.controls.latitude.valueChanges, {
    initialValue: this.form.controls.latitude.value,
  });
  protected readonly longitude = toSignal(this.form.controls.longitude.valueChanges, {
    initialValue: this.form.controls.longitude.value,
  });

  /** Zone found from the chosen point (null until a point is chosen). */
  protected readonly match = computed(() => {
    const lat = this.latitude();
    const lon = this.longitude();
    return lat !== null && lon !== null ? nearestZone(lat, lon, this.zones()) : null;
  });

  protected readonly submitted = signal(false);

  constructor() {
    // Ask MS5 for the zones; the static list stays in place if it does not answer.
    this.zonesStore.load();
  }

  /** Called when the user clicks the map, drags the pin or uses "Ma position". */
  protected onPick(point: MapPoint): void {
    const { latitude, longitude, ville } = this.form.controls;
    latitude.setValue(point.lat);
    longitude.setValue(point.lon);
    latitude.markAsDirty();
    longitude.markAsDirty();
    // Suggest the city from the zone, unless the user already typed one.
    const found = nearestZone(point.lat, point.lon, this.zones());
    if (found.covered && (!ville.value.trim() || !ville.dirty)) ville.setValue(found.zone.name);
  }

  protected fieldError(control: AbstractControl | null): string {
    const errors = control?.errors;
    if (!errors) return '';
    if (errors['min']) return `Minimum : ${Number(errors['min'].min).toLocaleString('fr-FR')}.`;
    if (errors['max']) return `Maximum : ${Number(errors['max'].max).toLocaleString('fr-FR')}.`;
    if (errors['integer']) return 'Nombre entier attendu.';
    return errorMessage(control);
  }

  protected submit(): void {
    this.error.set(null);
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const draft: ProprieteDraft = {
      adresse: v.adresse.trim(),
      ville: v.ville.trim(),
      type: v.type,
      surfaceM2: v.surfaceM2 ?? 0,
      valeur: v.valeur ?? 0,
      anneeConstruction: v.anneeConstruction,
      etage: v.type === 'APPARTEMENT' ? v.etage : null,
      latitude: v.latitude ?? 0,
      longitude: v.longitude ?? 0,
      // Zone of the chosen point (null outside the covered area). The backend overwrites every field.
      zoneId: this.zoneToSend(v.latitude, v.longitude),
    };

    this.saving.set(true);
    this.ref.disableClose = true;
    const request = this.editing
      ? this.api.update(this.editing.idPropriete, draft)
      : this.api.create(draft);
    request.subscribe({
      next: (saved) => this.ref.close(saved),
      error: (e: unknown) => {
        this.saving.set(false);
        this.ref.disableClose = false;
        this.error.set(httpMessage(e, "Enregistrement impossible pour le moment."));
      },
    });
  }

  private zoneToSend(lat: number | null, lon: number | null): string | null {
    if (lat === null || lon === null) return this.editing?.zoneId ?? null;
    const found = nearestZone(lat, lon, this.zones());
    return found.covered ? found.zone.id : null;
  }

  /** 0 means "not provided" (the backend stores primitives). */
  private coord(value: number | undefined): number | null {
    return value ? value : null;
  }
}
