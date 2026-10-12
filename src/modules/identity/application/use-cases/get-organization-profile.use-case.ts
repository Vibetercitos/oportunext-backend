import { NotFoundError } from '../../../../shared/domain/application-error.js';
import {
  OrganizationProfilePresenter,
  type OrganizationProfileView,
} from '../organization-profile-presenter.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';

/** Any authenticated role can view an organization's profile. */
export class GetOrganizationProfile {
  constructor(
    private readonly organizations: OrganizationRepositoryPort,
    private readonly presenter: OrganizationProfilePresenter,
  ) {}

  async execute(organizationId: string): Promise<OrganizationProfileView> {
    const organization = await this.organizations.findById(organizationId);
    if (!organization) throw new NotFoundError('organization');
    return this.presenter.present(organization);
  }
}
