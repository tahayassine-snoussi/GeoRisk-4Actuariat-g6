import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { APP_CONFIG } from '@core/config/app-config';
import { DEMO_CREDENTIALS } from '@core/auth/mock-auth.api';
import { NotifyService } from '@core/notifications/notify.service';
import { AutofocusDirective } from '@shared/directives/autofocus.directive';
import { errorMessage } from '@shared/forms/form-validation';
import { AuthShell } from '../auth-shell/auth-shell';

@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    AutofocusDirective,
    AuthShell,
  ],
  templateUrl: './login.page.html',
  styleUrl: '../auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);

  /** ?returnUrl=... set by authGuard (bound by withComponentInputBinding). */
  readonly returnUrl = input<string>();

  protected readonly demo = DEMO_CREDENTIALS;
  /** The demo account only exists with the mock identity provider. */
  protected readonly mockAuth = inject(APP_CONFIG).useMockAuth;
  protected readonly err = errorMessage;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected fillDemo(): void {
    this.form.setValue({ email: this.demo.email, password: this.demo.password });
  }

  protected submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.notify.success(`Bienvenue, ${user.prenom} !`);
        void this.router.navigateByUrl(this.safeReturnUrl());
      },
      error: (e: Error) => {
        this.loading.set(false);
        this.error.set(e.message || 'Connexion impossible pour le moment.');
      },
    });
  }

  /** Only internal paths of the member area are accepted (no open redirect). */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/espace') ? url : '/espace';
  }
}
