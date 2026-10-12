import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { EventEmitterPort, type ApplicationStatusChangedEvent } from '../../../../application/application/ports/event-emitter.port.js';
import { EventEmitterAdapter } from '../../../../application/infrastructure/out/adapters/event-emitter.adapter.js';
import { ProcessStatusChangeNotificationUseCase } from '../../../application/use-cases/process-status-change-notification.use-case.js';

@Injectable()
export class ApplicationStatusChangedListener implements OnModuleInit {
  constructor(
    @Inject(EventEmitterPort)
    private readonly eventEmitter: EventEmitterPort,
    @Inject(ProcessStatusChangeNotificationUseCase)
    private readonly useCase: ProcessStatusChangeNotificationUseCase,
  ) {}

  onModuleInit(): void {
    if (this.eventEmitter instanceof EventEmitterAdapter) {
      this.eventEmitter.registerListener(async (event: ApplicationStatusChangedEvent) => {
        await this.useCase.execute({
          applicationId: event.applicationId,
          opportunityId: event.opportunityId,
          volunteerId: event.volunteerId,
          newStatus: event.newStatus,
        });
      });
    }
  }
}
