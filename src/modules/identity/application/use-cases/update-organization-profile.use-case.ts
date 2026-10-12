import type { Actor } from '../../../../shared/domain/actor.js';
import {
  ForbiddenError,
  NotFoundError,
} from '../../../../shared/domain/application-error.js';
import type { OrganizationProfileInput } from '../../domain/organization.js';
import {
  OrganizationProfilePresenter,
  type OrganizationProfileView,
} from '../organization-profile-presenter.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';

export class UpdateOrganizationProfile {
  constructor(
    private readonly organizations: OrganizationRepositoryPort,
    private readonly presenter: OrganizationProfilePresenter,
  ) {}

  async execute(
    actor: Actor,
    organizationId: string,
    input: OrganizationProfileInput,
  ): Promise<OrganizationProfileView> {
    if (actor.orgId !== organizationId) throw new ForbiddenError();
    const organization = await this.organizations.findById(organizationId);
    if (!organization) throw new NotFoundError('organization');

    organization.updateProfile(input);
    await this.organizations.update(organization);
    return this.presenter.present(organization);
  }
}
