import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PublicNavbar } from '../public-navbar/public-navbar';
import { SiteFooter } from '../site-footer/site-footer';

/** Shell of the public pages (landing, login, register). */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, PublicNavbar, SiteFooter],
  template: `
    <a class="skip-link" href="#contenu">Aller au contenu</a>
    <app-public-navbar />
    <main id="contenu" tabindex="-1">
      <router-outlet />
    </main>
    <app-site-footer />
  `,
  styleUrl: '../layout-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {}
