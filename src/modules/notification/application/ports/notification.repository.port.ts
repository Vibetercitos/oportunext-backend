import type { NotificacionEnviada } from '../../domain/notification.js';

export abstract class NotificationRepositoryPort {
  /**
   * Tries to insert the notification record.
   * Returns true if successfully inserted, or false if idempotency_key already exists.
   */
  abstract tryInsert(notificacion: NotificacionEnviada): Promise<boolean>;
}
