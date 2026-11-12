import { NotFoundError } from '../../../../shared/domain/application-error.js';
import { AdminOverviewPort } from '../ports/admin-overview.port.js';

export class GetAdminOrganizationOverview {
  constructor(private readonly overview: AdminOverviewPort) {}

  async execute(id: string) {
    const result = await this.overview.organization(id);
    if (!result) throw new NotFoundError('Organization');
    return result;
  }
}

export class GetAdminUserOverview {
  constructor(private readonly overview: AdminOverviewPort) {}

  async execute(id: string) {
    const result = await this.overview.user(id);
    if (!result) throw new NotFoundError('User');
    return result;
  }
}
