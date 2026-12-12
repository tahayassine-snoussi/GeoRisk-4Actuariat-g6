import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PropertyApi } from '@core/api/property.api';
import { Propriete } from '@core/models';
import { httpMessage } from './property.helpers';

export interface DeletePropertyData {
  propriete: Propriete;
}

/** Confirmation before deleting. Calls the API itself and closes with `true` on success. */
@Component({
  selector: 'app-delete-property-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title class="title">
      <span class="title__icon"><mat-icon>delete</mat-icon></span>
      Supprimer ce logement ?
    </h2>
    <mat-dialog-content>
      <p class="lead">
        <strong>{{ data.propriete.adresse }}</strong
        >, {{ data.propriete.ville }}
      </p>
      <p class="gr-muted">Cette action est définitive : le logement sera retiré de votre espace.</p>
      @if (error(); as message) {
        <div class="alert" role="alert">
          <mat-icon>error</mat-icon>
          <span>{{ message }}</span>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="actions">
      <button mat-button type="button" mat-dialog-close [disabled]="deleting()">Annuler</button>
      <button mat-flat-button class="danger" type="button" [disabled]="deleting()" (click)="confirm()">
        @if (deleting()) {
          <mat-spinner diameter="18" />
        } @else {
          <mat-icon>delete</mat-icon>
        }
        Supprimer
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .title {
      display: flex;
      align-items: center;
      gap: var(--gr-space-3);
      color: var(--gr-navy);
    }
    .title__icon {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: var(--gr-radius-md);
      background: var(--gr-danger-100);
      color: var(--gr-danger);
    }
    .lead {
      margin-bottom: var(--gr-space-2);
    }
    .alert {
      display: flex;
      align-items: flex-start;
      gap: var(--gr-space-2);
      margin-top: var(--gr-space-3);
      padding: var(--gr-space-3) var(--gr-space-4);
      border-radius: var(--gr-radius-md);
      background: var(--gr-danger-100);
      color: var(--gr-danger);
      font-weight: 600;
    }
    .actions {
      padding: var(--gr-space-3) var(--gr-space-5) var(--gr-space-5);
      gap: var(--gr-space-2);
    }
    .danger {
      --mat-button-filled-container-color: var(--gr-danger);
      --mat-button-filled-label-text-color: #fff;
    }
    mat-spinner {
      display: inline-block;
      margin-right: var(--gr-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeletePropertyDialog {
  private readonly api = inject(PropertyApi);
  private readonly ref = inject<MatDialogRef<DeletePropertyDialog, boolean>>(MatDialogRef);
  protected readonly data = inject<DeletePropertyData>(MAT_DIALOG_DATA);

  protected readonly deleting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected confirm(): void {
    this.error.set(null);
    this.deleting.set(true);
    this.ref.disableClose = true;
    this.api.remove(this.data.propriete.idPropriete).subscribe({
      next: () => this.ref.close(true),
      error: (e: unknown) => {
        this.deleting.set(false);
        this.ref.disableClose = false;
        this.error.set(httpMessage(e, 'Suppression impossible pour le moment.'));
      },
    });
  }
}
