/**
 * In-app notifications shown in the bell menu.
 *
 * TODO(backend): there is no notification microservice yet. The source is still to decide
 * (RabbitMQ events -> gateway SSE/WebSocket, or polling). This front-end model is therefore
 * NOT a backend contract: adapt it when the real one exists.
 */
export type NotificationKind = 'FLOOD_ALERT' | 'QUOTE' | 'POLICY' | 'CLAIM' | 'INFO';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  /** ISO date-time */
  createdAt: string;
  read: boolean;
  /** Optional in-app link (router path). */
  link?: string;
}
