import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Logo } from '@shared/ui/logo/logo';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, MatButtonModule, Logo],
  template: `
    <main class="wrap">
      <app-logo [size]="64" [withText]="false" />
      <p class="code gr-display">404</p>
      <h1>Cette page est introuvable</h1>
      <p class="gr-muted">Le lien est peut-être erroné, ou la page a été déplacée.</p>
      <a mat-flat-button routerLink="/">Retour à l'accueil</a>
    </main>
  `,
  styles: `
    .wrap {
      min-height: 100dvh;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: var(--gr-space-3);
      padding: var(--gr-space-5);
      text-align: center;
    }
    .code {
      font-size: 5rem;
      line-height: 1;
      margin: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {}
