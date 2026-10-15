import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { NotificationOutboxOrmEntity } from '../../../../notification/infrastructure/notification-outbox.orm.entity.js';
import type {
  ApplicationStatusChangedEvent,
  EventEmitterPort,
} from '../../../application/ports/event-emitter.port.js';

export const APPLICATION_STATUS_CHANGED_EVENT = 'application.status_changed';

@Injectable()
export class EventEmitterAdapter implements EventEmitterPort {
  constructor(private readonly dataSource: DataSource) {}
  private readonly listeners: Array<
    (event: ApplicationStatusChangedEvent) => Promise<void>
  > = [];

  registerListener(
    listener: (event: ApplicationStatusChangedEvent) => Promise<void>,
  ): void {
    this.listeners.push(listener);
  }

  async emitApplicationStatusChanged(
    event: ApplicationStatusChangedEvent,
  ): Promise<void> {
    await currentEntityManager(this.dataSource).getRepository(NotificationOutboxOrmEntity).insert({
      id: crypto.randomUUID(),
      applicationId: event.applicationId,
      volunteerId: event.volunteerId,
      newStatus: event.newStatus,
      changedAt: event.changedAt,
      enqueuedAt: null,
    });
    for (const listener of this.listeners) {
      await listener(event);
    }
  }
}
