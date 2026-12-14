import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PropertyApi } from '@core/api/property.api';
import { httpMessage } from '../properties/property.helpers';

const CONFIRM_WORD = 'SUPPRIMER';

/** Last confirmation before deleting the account. Calls the API and closes with `true` on success. */
@Component({
  selector: 'app-delete-account-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title class="title">
      <span class="title__icon"><mat-icon>person_remove</mat-icon></span>
      Supprimer mon compte ?
    </h2>
    <mat-dialog-content>
      <p>Cette action est <strong>définitive</strong>. Seront supprimés :</p>
      <ul class="list">
        <li><mat-icon>badge</mat-icon> votre profil et votre photo</li>
        <li><mat-icon>home_work</mat-icon> tous vos logements enregistrés</li>
        <li><mat-icon>key</mat-icon> votre accès de connexion</li>
      </ul>

      <label class="confirm">
        <span>Pour confirmer, tapez <b>{{ word }}</b></span>
        <input
          type="text"
          autocomplete="off"
          [ngModel]="typed()"
          (ngModelChange)="typed.set($event)"
          [disabled]="deleting()"
          [placeholder]="word"
        />
      </label>

      @if (error(); as message) {
        <div class="alert" role="alert">
          <mat-icon>error</mat-icon>
          <span>{{ message }}</span>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="actions">
      <button mat-button type="button" mat-dialog-close [disabled]="deleting()">Annuler</button>
      <button
        mat-flat-button
        class="danger"
        type="button"
        [disabled]="!confirmed() || deleting()"
        (click)="confirm()"
      >
        @if (deleting()) {
          <mat-spinner diameter="18" />
        } @else {
          <mat-icon>delete_forever</mat-icon>
        }
        Supprimer définitivement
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
    .list {
      list-style: none;
      margin: 0 0 var(--gr-space-4);
      padding: 0;
      display: grid;
      gap: var(--gr-space-2);

      li {
        display: flex;
        align-items: center;
        gap: var(--gr-space-2);
        padding: var(--gr-space-2) var(--gr-space-3);
        border-radius: var(--gr-radius-sm);
        background: var(--gr-cream);
      }
      mat-icon {
        color: var(--gr-danger);
      }
    }
    .confirm {
      display: grid;
      gap: 6px;

      input {
        height: 46px;
        padding: 0 var(--gr-space-3);
        border: 1.5px solid var(--gr-line);
        border-radius: var(--gr-radius-md);
        font: inherit;
        letter-spacing: 0.08em;

        &:focus {
          outline: none;
          border-color: var(--gr-danger);
        }
      }
    }
    .alert {
      display: flex;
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
export class DeleteAccountDialog {
  private readonly api = inject(PropertyApi);
  private readonly ref = inject<MatDialogRef<DeleteAccountDialog, boolean>>(MatDialogRef);

  protected readonly word = CONFIRM_WORD;
  protected readonly typed = signal('');
  protected readonly confirmed = computed(() => this.typed().trim().toUpperCase() === CONFIRM_WORD);
  protected readonly deleting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected confirm(): void {
    this.error.set(null);
    this.deleting.set(true);
    this.ref.disableClose = true;
    this.api.deleteMe().subscribe({
      next: () => this.ref.close(true),
      error: (e: unknown) => {
        this.deleting.set(false);
        this.ref.disableClose = false;
        this.error.set(httpMessage(e, 'Suppression du compte impossible pour le moment.'));
      },
    });
  }
}
