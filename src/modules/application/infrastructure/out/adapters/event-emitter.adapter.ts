import { Injectable } from '@nestjs/common';
import type {
  ApplicationStatusChangedEvent,
  EventEmitterPort,
} from '../../../application/ports/event-emitter.port.js';

export const APPLICATION_STATUS_CHANGED_EVENT = 'application.status_changed';

@Injectable()
export class EventEmitterAdapter implements EventEmitterPort {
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
    for (const listener of this.listeners) {
      await listener(event);
    }
  }
}
