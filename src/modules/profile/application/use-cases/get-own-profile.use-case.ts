import type { Actor } from '../../../../shared/domain/actor.js';
import { ProfilePresenter, type OwnerProfileView } from '../profile-presenter.js';
import type { ProfileRepositoryPort } from '../ports/profile.repository.port.js';

export class GetOwnProfile {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly presenter: ProfilePresenter,
  ) {}

  async execute(actor: Actor): Promise<OwnerProfileView> {
    const profile = await this.profiles.findByUserId(actor.userId);
    return profile
      ? this.presenter.owner(profile)
      : this.presenter.empty(actor.userId);
  }
}
