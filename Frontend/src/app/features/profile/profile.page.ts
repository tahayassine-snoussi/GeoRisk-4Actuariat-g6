import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { PropertyApi } from '@core/api/property.api';
import { AuthService } from '@core/auth/auth.service';
import { APP_CONFIG } from '@core/config/app-config';
import { ProfileDraft, Propriete } from '@core/models';
import { NotificationsStore } from '@core/notifications/notifications.store';
import { NotifyService } from '@core/notifications/notify.service';
import { errorMessage, tunisianPhone } from '@shared/forms/form-validation';
import { Avatar } from '@shared/ui/avatar/avatar';
import { fileToAvatarDataUrl } from '@shared/utils/image';
import { httpMessage } from '../properties/property.helpers';
import { DeleteAccountDialog } from './delete-account.dialog';

/** "Mon profil": identity, photo, security and account deletion (MS1 — /api/proprietaires/me). */
@Component({
  selector: 'app-profile-page',
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    Avatar,
  ],
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(PropertyApi);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  private readonly notifications = inject(NotificationsStore);
  private readonly dialog = inject(MatDialog);
  private readonly cfg = inject(APP_CONFIG);

  protected readonly user = this.auth.user;
  protected readonly accountUrl = `${this.cfg.auth.keycloakUrl}/realms/${this.cfg.auth.realm}/account`;

  protected readonly form = this.fb.group({
    prenom: [this.user()?.prenom ?? '', [Validators.required, Validators.maxLength(60)]],
    nom: [this.user()?.nom ?? '', [Validators.required, Validators.maxLength(60)]],
    telephone: [this.user()?.telephone ?? '', [Validators.required, tunisianPhone]],
    email: this.fb.control({ value: this.user()?.email ?? '', disabled: true }),
  });

  protected readonly photo = signal<string | null>(this.user()?.photo ?? null);
  private readonly saved = signal<ProfileDraft>(this.snapshot());
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly properties = signal<Propriete[]>([]);

  /** True when the form or the photo differs from what is stored. */
  protected readonly changed = computed(() => {
    const v = this.values();
    const s = this.saved();
    return (
      (v.prenom ?? '').trim() !== s.prenom ||
      (v.nom ?? '').trim() !== s.nom ||
      (v.telephone ?? '').trim() !== s.telephone ||
      this.photo() !== s.photo
    );
  });

  protected readonly totalValue = computed(() =>
    this.properties().reduce((sum, p) => sum + (p.valeur ?? 0), 0),
  );

  constructor() {
    this.api.me().subscribe({
      next: (me) => {
        const draft: ProfileDraft = {
          prenom: me.prenom ?? '',
          nom: me.nom ?? '',
          telephone: me.telephone ?? '',
          photo: me.photo ?? null,
        };
        this.form.patchValue(draft);
        this.photo.set(draft.photo);
        this.saved.set(draft);
        this.loading.set(false);
      },
      error: () => this.loading.set(false), // the session data already filled the form
    });
    this.api.list().subscribe({ next: (list) => this.properties.set(list), error: () => undefined });
  }

  protected fieldError(name: 'prenom' | 'nom' | 'telephone'): string {
    return errorMessage(this.form.controls[name]);
  }

  protected async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // allows choosing the same file again
    if (!file) return;
    this.uploading.set(true);
    try {
      this.photo.set(await fileToAvatarDataUrl(file));
    } catch (e) {
      this.notify.error(e instanceof Error ? e.message : 'Image illisible.');
    } finally {
      this.uploading.set(false);
    }
  }

  protected removePhoto(): void {
    this.photo.set(null);
  }

  protected reset(): void {
    const s = this.saved();
    this.form.reset({ ...s, email: this.user()?.email ?? '' });
    this.photo.set(s.photo);
    this.error.set(null);
  }

  protected save(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const draft: ProfileDraft = {
      prenom: v.prenom.trim(),
      nom: v.nom.trim(),
      telephone: v.telephone.trim(),
      photo: this.photo(),
    };
    this.saving.set(true);
    this.api.updateMe(draft).subscribe({
      next: (me) => {
        const saved: ProfileDraft = {
          prenom: me.prenom ?? draft.prenom,
          nom: me.nom ?? draft.nom,
          telephone: me.telephone ?? draft.telephone,
          photo: me.photo ?? null,
        };
        this.saved.set(saved);
        this.photo.set(saved.photo);
        this.auth.patchUser(saved);
        this.saving.set(false);
        this.form.markAsPristine();
        this.notify.success('Profil mis à jour.');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(httpMessage(e, 'Enregistrement impossible pour le moment.'));
      },
    });
  }

  protected deleteAccount(): void {
    this.dialog
      .open<DeleteAccountDialog, void, boolean>(DeleteAccountDialog, {
        width: '460px',
        maxWidth: '94vw',
      })
      .afterClosed()
      .subscribe((deleted) => {
        if (!deleted) return;
        this.notifications.reset();
        this.auth.endSessionLocally('/');
        this.notify.info('Votre compte a été supprimé.');
      });
  }

  private snapshot(): ProfileDraft {
    const u = this.user();
    return {
      prenom: u?.prenom ?? '',
      nom: u?.nom ?? '',
      telephone: u?.telephone ?? '',
      photo: u?.photo ?? null,
    };
  }
}
