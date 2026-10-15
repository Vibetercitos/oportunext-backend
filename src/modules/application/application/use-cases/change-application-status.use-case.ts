import type { Application, ApplicationStatus } from '../../domain/application.js';
import { ApplicationNotFoundError, UnauthorizedManagerError } from '../../domain/errors.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';
import type { EventEmitterPort } from '../ports/event-emitter.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import type { OpportunityPort } from '../ports/opportunity.port.js';

export class ChangeApplicationStatusUseCase {
  constructor(
    private readonly applications: ApplicationRepositoryPort,
    private readonly events: EventEmitterPort,
    private readonly opportunities: OpportunityPort,
    private readonly transactions?: TransactionManager,
  ) {}

  async execute(input: { applicationId: string; managerOrgId: string; newStatus: ApplicationStatus }): Promise<Application> {
    const application = await this.applications.findById(input.applicationId);
    if (!application) throw new ApplicationNotFoundError(input.applicationId);
    const opportunity = await this.opportunities.findById(application.opportunityId);
    if (!opportunity || opportunity.organizationId !== input.managerOrgId) throw new UnauthorizedManagerError();
    const previousStatus = application.status;
    application.changeStatus(input.newStatus);
    const saveAndQueue = async () => {
      await this.applications.save(application);
      await this.events.emitApplicationStatusChanged({
        applicationId: application.id,
        opportunityId: application.opportunityId,
        volunteerId: application.volunteerId,
        previousStatus,
        newStatus: application.status,
        changedAt: application.updatedAt,
      });
    };
    if (this.transactions) await this.transactions.run(saveAndQueue);
    else await saveAndQueue();
    return application;
  }
}
