import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotifyService } from '@core/notifications/notify.service';
import { AutofocusDirective } from '@shared/directives/autofocus.directive';
import {
  errorMessage,
  passwordsMatch,
  strongPassword,
  tunisianPhone,
} from '@shared/forms/form-validation';
import { AuthShell } from '../auth-shell/auth-shell';

/**
 * "Become a member". Fields = Proprietaire entity of MS1 (nom, prenom, email, telephone)
 * + password for the future identity provider.
 * TODO(MS1/auth): on success the backend should create the Proprietaire and fill keycloakUserId.
 */
@Component({
  selector: 'app-register-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    AutofocusDirective,
    AuthShell,
  ],
  templateUrl: './register.page.html',
  styleUrl: '../auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);

  protected readonly err = errorMessage;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = this.fb.group(
    {
      prenom: ['', [Validators.required, Validators.maxLength(60)]],
      nom: ['', [Validators.required, Validators.maxLength(60)]],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', [Validators.required, tunisianPhone]],
      password: ['', [Validators.required, strongPassword]],
      confirmPassword: ['', [Validators.required]],
      acceptTerms: [false, [Validators.requiredTrue]],
    },
    { validators: passwordsMatch },
  );

  protected submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { prenom, nom, email, telephone, password } = this.form.getRawValue();
    this.loading.set(true);
    this.auth.register({ prenom, nom, email, telephone, password }).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.notify.success(`Bienvenue chez GeoRisk Habitat, ${user.prenom} !`);
        void this.router.navigateByUrl('/espace');
      },
      error: (e: Error) => {
        this.loading.set(false);
        this.error.set(e.message || 'Inscription impossible pour le moment.');
      },
    });
  }
}
