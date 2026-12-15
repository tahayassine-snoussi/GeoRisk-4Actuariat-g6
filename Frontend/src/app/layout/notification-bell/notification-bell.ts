import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';
import { AppNotification, NotificationKind } from '@core/models';
import { NotificationsStore } from '@core/notifications/notifications.store';

const ICONS: Record<NotificationKind, string> = {
  FLOOD_ALERT: 'flood',
  QUOTE: 'request_quote',
  POLICY: 'contract',
  CLAIM: 'assignment',
  INFO: 'info',
};

@Component({
  selector: 'app-notification-bell',
  imports: [MatBadgeModule, MatButtonModule, MatIconModule, MatMenuModule, RouterLink, DatePipe],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationBell {
  protected readonly store = inject(NotificationsStore);
  private readonly router = inject(Router);

  protected icon(kind: NotificationKind): string {
    return ICONS[kind];
  }

  protected open(n: AppNotification): void {
    this.store.markAsRead(n.id);
    if (n.link) void this.router.navigateByUrl(n.link);
  }
}
