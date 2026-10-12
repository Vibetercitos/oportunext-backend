import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type {
  OrganizationListItem,
  OrganizationRepositoryPort,
} from '../ports/organization.repository.port.js';

export class ListOrganizations {
  constructor(private readonly organizations: OrganizationRepositoryPort) {}

  execute(query: PageQuery): Promise<Page<OrganizationListItem>> {
    return this.organizations.list(query);
  }
}
