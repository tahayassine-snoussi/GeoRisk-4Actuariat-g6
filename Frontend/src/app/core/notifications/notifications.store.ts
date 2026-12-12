import { Injectable, computed, inject, signal } from '@angular/core';
import { AppNotification } from '../models';
import { NotificationApi } from './notification.api';

/** State of the bell menu (signals). Loaded by the authenticated layout. */
@Injectable({ providedIn: 'root' })
export class NotificationsStore {
  private readonly api = inject(NotificationApi);

  private readonly items = signal<AppNotification[]>([]);
  readonly loading = signal(false);

  readonly all = this.items.asReadonly();
  readonly unreadCount = computed(() => this.items().filter((n) => !n.read).length);
  readonly latest = computed(() => this.items().slice(0, 5));

  load(): void {
    this.loading.set(true);
    this.api.list().subscribe({
      next: (list) => this.items.set(list),
      complete: () => this.loading.set(false),
      error: () => this.loading.set(false),
    });
  }

  markAsRead(id: string): void {
    this.items.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    this.api.markAsRead(id).subscribe();
  }

  markAllAsRead(): void {
    this.items.update((list) => list.map((n) => ({ ...n, read: true })));
    this.api.markAllAsRead().subscribe();
  }

  reset(): void {
    this.items.set([]);
  }
}
