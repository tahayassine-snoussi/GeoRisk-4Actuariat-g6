import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MOCK_NOTIFICATIONS } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { AppNotification } from '../models';

/**
 * Source of the notifications shown in the bell menu.
 * TODO(backend): no notification endpoint exists. Candidates: SSE/WebSocket exposed by the gateway
 * and fed by RabbitMQ events (flood alerts MS5, quote expiry MS3, claim status MS4, policy MS2).
 */
export abstract class NotificationApi {
  abstract list(): Observable<AppNotification[]>;
  abstract markAsRead(id: string): Observable<void>;
  abstract markAllAsRead(): Observable<void>;
}

@Injectable()
export class MockNotificationApi extends NotificationApi {
  private readonly respond = mockResponder();

  list(): Observable<AppNotification[]> {
    return this.respond.ok(MOCK_NOTIFICATIONS);
  }

  markAsRead(): Observable<void> {
    return this.respond.ok(undefined);
  }

  markAllAsRead(): Observable<void> {
    return this.respond.ok(undefined);
  }
}
