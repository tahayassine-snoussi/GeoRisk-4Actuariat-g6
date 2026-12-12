import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationsStore } from '@core/notifications/notifications.store';
import { AppNavbar } from '../app-navbar/app-navbar';
import { SiteFooter } from '../site-footer/site-footer';

/** Shell of the authenticated area (/espace/**). Every feature page renders inside it. */
@Component({
  selector: 'app-app-layout',
  imports: [RouterOutlet, AppNavbar, SiteFooter],
  template: `
    <a class="skip-link" href="#contenu">Aller au contenu</a>
    <app-app-navbar />
    <main id="contenu" tabindex="-1">
      <div class="gr-container page">
        <router-outlet />
      </div>
    </main>
    <app-site-footer variant="compact" />
  `,
  styleUrl: '../layout-shell.scss',
  styles: `
    .page {
      padding-block: var(--gr-space-6) var(--gr-space-7);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLayout implements OnInit {
  private readonly notifications = inject(NotificationsStore);

  ngOnInit(): void {
    this.notifications.load();
  }
}
