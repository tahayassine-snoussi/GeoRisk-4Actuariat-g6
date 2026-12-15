import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Logo } from '@shared/ui/logo/logo';

/** Two-column frame shared by the login / register / forgot-password pages. */
@Component({
  selector: 'app-auth-shell',
  imports: [MatIconModule, Logo],
  template: `
    <div class="gr-container frame">
      <aside class="brand" aria-hidden="true">
        <app-logo [size]="52" [inverted]="true" />
        <p class="brand__title">{{ tagline() }}</p>
        <ul>
          <li><mat-icon>map</mat-icon> Score de risque de votre zone</li>
          <li><mat-icon>request_quote</mat-icon> Devis calculé en ligne</li>
          <li><mat-icon>notifications_active</mat-icon> Alertes inondation</li>
        </ul>
        <span class="arc"></span>
      </aside>

      <section class="panel" [attr.aria-labelledby]="headingId">
        <h1 [id]="headingId" class="gr-display title">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="gr-muted subtitle">{{ subtitle() }}</p>
        }
        <ng-content />
      </section>
    </div>
  `,
  styleUrl: './auth-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly tagline = input('Votre logement, mieux protégé face aux inondations.');

  protected readonly headingId = 'auth-title';
}
