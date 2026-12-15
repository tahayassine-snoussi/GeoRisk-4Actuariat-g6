import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Logo } from '@shared/ui/logo/logo';
import { NotificationBell } from '../notification-bell/notification-bell';
import { UserMenu } from '../user-menu/user-menu';
import { APP_NAV } from '../nav-items';

@Component({
  selector: 'app-app-navbar',
  imports: [
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    Logo,
    NotificationBell,
    UserMenu,
  ],
  templateUrl: './app-navbar.html',
  styleUrl: './app-navbar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppNavbar {
  protected readonly items = APP_NAV;
}
