import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NotificationsStore } from '@core/notifications/notifications.store';
import { PageHeader } from '@shared/ui/page-header/page-header';

/** Full list of notifications (mock source, see NotificationApi). */
@Component({
  selector: 'app-notifications-page',
  imports: [DatePipe, MatButtonModule, MatIconModule, PageHeader],
  template: `
    <app-page-header
      eyebrow="Centre de notifications"
      title="Mes notifications"
      subtitle="Alertes inondation, devis, contrats et sinistres."
    >
      <button
        mat-stroked-button
        type="button"
        [disabled]="store.unreadCount() === 0"
        (click)="store.markAllAsRead()"
      >
        <mat-icon>done_all</mat-icon>
        Tout marquer comme lu
      </button>
    </app-page-header>

    <ul class="list">
      @for (n of store.all(); track n.id) {
        <li class="item" [class.unread]="!n.read">
          <div>
            <strong>{{ n.title }}</strong>
            <p>{{ n.message }}</p>
            <span class="date">{{ n.createdAt | date: 'EEEE d MMMM, HH:mm' }}</span>
          </div>
          @if (!n.read) {
            <button mat-button type="button" (click)="store.markAsRead(n.id)">
              Marquer comme lu
            </button>
          }
        </li>
      } @empty {
        <li class="item">Aucune notification.</li>
      }
    </ul>
  `,
  styles: `
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--gr-space-3);
    }
    .item {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: var(--gr-space-4);
      padding: var(--gr-space-4) var(--gr-space-5);
      background: var(--gr-surface);
      border: 1px solid var(--gr-line);
      border-left: 4px solid var(--gr-line);
      border-radius: var(--gr-radius-md);
      p {
        margin: 4px 0;
        color: var(--gr-ink-muted);
      }
    }
    .item.unread {
      border-left-color: var(--gr-orange);
    }
    .date {
      font-size: 0.82rem;
      color: var(--gr-ink-muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPage {
  protected readonly store = inject(NotificationsStore);
}
