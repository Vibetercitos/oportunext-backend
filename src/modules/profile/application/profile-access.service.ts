import { NotFoundError } from '../../../shared/domain/application-error.js';
import {
  type ManagerProfileSummary,
  type ManagerProfileView,
  type OwnerProfileView,
  ProfileAccessPort,
} from './ports/profile-access.port.js';
import type { ProfilePresenter } from './profile-presenter.js';
import type { ProfileRepositoryPort } from './ports/profile.repository.port.js';

/**
 * Public application service for other capabilities. Authorization is decided
 * by the caller (for example, postulaciones verifies the manager owns the
 * opportunity); this service only shapes the profile view.
 */
export class ProfileAccessService extends ProfileAccessPort {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly presenter: ProfilePresenter,
  ) {
    super();
  }

  async managerView(volunteerUserId: string): Promise<ManagerProfileView> {
    const profile = await this.profileFor(volunteerUserId);
    return this.presenter.manager(profile);
  }

  async managerSummary(volunteerUserId: string): Promise<ManagerProfileSummary> {
    const profile = await this.profileFor(volunteerUserId);
    return this.presenter.managerSummary(profile);
  }

  async adminView(volunteerUserId: string): Promise<OwnerProfileView> {
    const profile = await this.profileFor(volunteerUserId);
    return this.presenter.owner(profile);
  }

  private async profileFor(volunteerUserId: string) {
    const profile = await this.profiles.findByUserId(volunteerUserId);
    if (!profile) throw new NotFoundError('profile');
    return profile;
  }
}
