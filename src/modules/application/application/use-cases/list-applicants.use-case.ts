import type { Application } from '../../domain/application.js';
import type {
  ApplicationRepositoryPort,
  PaginatedResult,
} from '../ports/application.repository.port.js';
import type {
  ApplicantProfileView,
  PerfilLookupPort,
} from '../ports/perfil-lookup.port.js';

export interface ListApplicantsInput {
  opportunityId: string;
  managerUserId: string;
  managerOrgId: string;
  page?: number;
  pageSize?: number;
}

export interface ApplicantWithProfileView {
  application: Application;
  profile: ApplicantProfileView | null;
}

export class ListApplicantsUseCase {
  constructor(
    private readonly applicationRepo: ApplicationRepositoryPort,
    private readonly perfilLookup: PerfilLookupPort,
  ) {}

  async execute(
    input: ListApplicantsInput,
  ): Promise<PaginatedResult<ApplicantWithProfileView>> {
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20));

    const result = await this.applicationRepo.findByOpportunityId(
      input.opportunityId,
      page,
      pageSize,
    );

    const items = await Promise.all(
      result.items.map(async (app) => {
        const profile = await this.perfilLookup.getApplicantProfileForManager({
          volunteerUserId: app.volunteerId,
          managerUserId: input.managerUserId,
          managerOrgId: input.managerOrgId,
        });
        return {
          application: app,
          profile,
        };
      }),
    );

    return {
      items,
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    };
  }
}
