import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PageHeader } from '../page-header/page-header';

/**
 * Placeholder for a feature whose screens are not built yet.
 * It documents which microservice and which gateway routes the feature will use.
 */
@Component({
  selector: 'app-coming-soon',
  imports: [MatIconModule, MatButtonModule, RouterLink, PageHeader],
  template: `
    <app-page-header [eyebrow]="service()" [title]="title()" [subtitle]="subtitle()" />

    <section class="card" aria-labelledby="planned-title">
      <div class="badge">
        <mat-icon>{{ icon() }}</mat-icon>
        <span>Bientôt disponible</span>
      </div>

      <h2 id="planned-title" class="card__title">Ce que vous pourrez faire ici</h2>
      <ul class="planned">
        @for (item of planned(); track item) {
          <li>
            <mat-icon class="planned__icon">check_circle</mat-icon>
            <span>{{ item }}</span>
          </li>
        }
      </ul>

      <div class="tech">
        <span class="tech__label">Routes gateway prévues</span>
        <div class="tech__routes">
          @for (r of gatewayRoutes(); track r) {
            <code>{{ r }}</code>
          }
        </div>
      </div>

      <a mat-stroked-button routerLink="/espace">
        <mat-icon>arrow_back</mat-icon>
        Retour au tableau de bord
      </a>
    </section>
  `,
  styleUrl: './coming-soon.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoon {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  /** e.g. "MS1 · property-service" */
  readonly service = input.required<string>();
  readonly icon = input('construction');
  readonly planned = input<string[]>([]);
  readonly gatewayRoutes = input<string[]>([]);
}
