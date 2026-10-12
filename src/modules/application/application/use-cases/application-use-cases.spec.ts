import { describe, expect, it } from 'vitest';
import { Application } from '../../domain/application.js';
import {
  ApplicationDuplicateError,
  ApplicationNotFoundError,
  ProfileIncompleteError,
} from '../../domain/errors.js';
import {
  ApplicationRepositoryPort,
  type PaginatedResult,
} from '../ports/application.repository.port.js';
import {
  type ApplicantProfileView,
  PerfilLookupPort,
} from '../ports/perfil-lookup.port.js';
import {
  type ApplicationStatusChangedEvent,
  EventEmitterPort,
} from '../ports/event-emitter.port.js';
import { ApplyUseCase } from './apply.use-case.js';
import { ListOwnApplicationsUseCase } from './list-own-applications.use-case.js';
import { WithdrawApplicationUseCase } from './withdraw-application.use-case.js';
import { ChangeApplicationStatusUseCase } from './change-application-status.use-case.js';

class MemoryApplicationRepository extends ApplicationRepositoryPort {
  private readonly apps: Application[] = [];

  async save(app: Application): Promise<void> {
    const idx = this.apps.findIndex((a) => a.id === app.id);
    if (idx >= 0) {
      this.apps[idx] = app;
    } else {
      this.apps.push(app);
    }
  }

  async findById(id: string): Promise<Application | null> {
    return this.apps.find((a) => a.id === id) ?? null;
  }

  async findByOpportunityAndVolunteer(
    opportunityId: string,
    volunteerId: string,
  ): Promise<Application | null> {
    return (
      this.apps.find(
        (a) =>
          a.opportunityId === opportunityId && a.volunteerId === volunteerId,
      ) ?? null
    );
  }

  async findByVolunteerId(
    volunteerId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<Application>> {
    const items = this.apps.filter((a) => a.volunteerId === volunteerId);
    return { items, total: items.length, page, pageSize };
  }

  async findByOpportunityId(
    opportunityId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<Application>> {
    const items = this.apps.filter((a) => a.opportunityId === opportunityId);
    return { items, total: items.length, page, pageSize };
  }
}

class FakePerfilLookup extends PerfilLookupPort {
  constructor(private isComplete = true) {
    super();
  }

  async isProfileComplete(): Promise<boolean> {
    return this.isComplete;
  }

  async getApplicantProfileForManager(): Promise<ApplicantProfileView | null> {
    return {
      userId: 'vol1',
      firstName: 'Ana',
      lastName: 'Torres',
      documentType: 'dni',
      skills: [],
      interests: [],
      hasCv: false,
    };
  }
}

class FakeEventEmitter extends EventEmitterPort {
  readonly events: ApplicationStatusChangedEvent[] = [];

  async emitApplicationStatusChanged(
    event: ApplicationStatusChangedEvent,
  ): Promise<void> {
    this.events.push(event);
  }
}

describe('Casos de uso de postulaciones', () => {
  it('postulación exitosa con perfil completo', async () => {
    const repo = new MemoryApplicationRepository();
    const perfil = new FakePerfilLookup(true);
    const useCase = new ApplyUseCase(repo, perfil);

    const app = await useCase.execute({
      opportunityId: 'opp1',
      volunteerUserId: 'vol1',
    });

    expect(app.id).toBeDefined();
    expect(app.status).toBe('submitted');
  });

  it('falla con perfil incompleto', async () => {
    const repo = new MemoryApplicationRepository();
    const perfil = new FakePerfilLookup(false);
    const useCase = new ApplyUseCase(repo, perfil);

    await expect(
      useCase.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' }),
    ).rejects.toThrow(ProfileIncompleteError);
  });

  it('falla en postulación duplicada', async () => {
    const repo = new MemoryApplicationRepository();
    const perfil = new FakePerfilLookup(true);
    const useCase = new ApplyUseCase(repo, perfil);

    await useCase.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' });

    await expect(
      useCase.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' }),
    ).rejects.toThrow(ApplicationDuplicateError);
  });

  it('permite listar mis postulaciones', async () => {
    const repo = new MemoryApplicationRepository();
    const perfil = new FakePerfilLookup(true);
    const applyUseCase = new ApplyUseCase(repo, perfil);
    const listUseCase = new ListOwnApplicationsUseCase(repo);

    await applyUseCase.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' });

    const result = await listUseCase.execute({ volunteerUserId: 'vol1' });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].opportunityId).toBe('opp1');
  });

  it('permite retirar postulación propia', async () => {
    const repo = new MemoryApplicationRepository();
    const perfil = new FakePerfilLookup(true);
    const applyUseCase = new ApplyUseCase(repo, perfil);
    const withdrawUseCase = new WithdrawApplicationUseCase(repo);

    const app = await applyUseCase.execute({
      opportunityId: 'opp1',
      volunteerUserId: 'vol1',
    });

    const withdrawn = await withdrawUseCase.execute({
      applicationId: app.id,
      volunteerUserId: 'vol1',
    });

    expect(withdrawn.status).toBe('withdrawn');
  });

  it('falla al retirar postulación ajena o inexistente', async () => {
    const repo = new MemoryApplicationRepository();
    const withdrawUseCase = new WithdrawApplicationUseCase(repo);

    await expect(
      withdrawUseCase.execute({
        applicationId: 'app-fake',
        volunteerUserId: 'vol1',
      }),
    ).rejects.toThrow(ApplicationNotFoundError);
  });

  it('gestor cambia estado de postulación y emite evento', async () => {
    const repo = new MemoryApplicationRepository();
    const perfil = new FakePerfilLookup(true);
    const applyUseCase = new ApplyUseCase(repo, perfil);
    const events = new FakeEventEmitter();
    const changeStatusUseCase = new ChangeApplicationStatusUseCase(
      repo,
      events,
    );

    const app = await applyUseCase.execute({
      opportunityId: 'opp1',
      volunteerUserId: 'vol1',
    });

    const updated = await changeStatusUseCase.execute({
      applicationId: app.id,
      managerUserId: 'mgr1',
      managerOrgId: 'org1',
      newStatus: 'accepted',
    });

    expect(updated.status).toBe('accepted');
    expect(events.events).toHaveLength(1);
    expect(events.events[0].previousStatus).toBe('submitted');
    expect(events.events[0].newStatus).toBe('accepted');
  });
});
