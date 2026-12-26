import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RiskApi } from '@core/api/risk.api';
import { RiskZone } from '@core/models';
import { zoneErrorMessage } from './risk-zone.helpers';

/**
 * Confirmation before deleting a zone: its id must be typed, because MS5 also deletes the readings
 * and the alerts, and does not check whether properties (MS1) still use the zone.
 * Closes with `true` on success.
 */
@Component({
  selector: 'app-delete-zone-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    <h2 mat-dialog-title class="title">
      <span class="title__icon"><mat-icon>delete</mat-icon></span>
      Supprimer {{ zone.name }} ?
    </h2>
    <mat-dialog-content>
      <p>
        Cette action est définitive. Les relevés de pluie et les alertes de la zone sont aussi
        supprimés.
      </p>
      <p>
        <strong>Les logements déjà rattachés à {{ zone.id }} gardent ce code</strong>, mais ils
        n'auront plus ni vigilance ni alerte.
      </p>
      <mat-form-field>
        <mat-label>Tapez {{ zone.id }} pour confirmer</mat-label>
        <input
          matInput
          autocomplete="off"
          [value]="typed()"
          [disabled]="deleting()"
          (input)="typed.set($any($event.target).value)"
        />
      </mat-form-field>
      @if (error(); as message) {
        <p class="alert" role="alert">{{ message }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="dialog-actions">
      <button mat-button type="button" mat-dialog-close [disabled]="deleting()">Annuler</button>
      <button
        mat-flat-button
        class="danger"
        type="button"
        [disabled]="!confirmed() || deleting()"
        (click)="confirm()"
      >
        <mat-icon>delete</mat-icon>
        {{ deleting() ? 'Suppression…' : 'Supprimer' }}
      </button>
    </mat-dialog-actions>
  `,
  styleUrl: './zone-dialogs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteZoneDialog {
  private readonly api = inject(RiskApi);
  private readonly ref = inject<MatDialogRef<DeleteZoneDialog, boolean>>(MatDialogRef);
  protected readonly zone = inject<RiskZone>(MAT_DIALOG_DATA);

  protected readonly typed = signal('');
  protected readonly deleting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly confirmed = computed(
    () => this.typed().trim().toUpperCase() === this.zone.id.toUpperCase(),
  );

  protected confirm(): void {
    if (!this.confirmed() || this.deleting()) return;
    this.error.set(null);
    this.deleting.set(true);
    this.ref.disableClose = true;
    this.api.removeZone(this.zone.id).subscribe({
      next: () => this.ref.close(true),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.ref.disableClose = false;
        this.error.set(zoneErrorMessage(err));
      },
    });
  }
}
