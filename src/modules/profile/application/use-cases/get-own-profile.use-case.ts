import type { Actor } from '../../../../shared/domain/actor.js';
import { ProfilePresenter, type OwnerProfileView } from '../profile-presenter.js';
import type { AccountNamePort } from '../ports/account-name.port.js';
import type { ProfileRepositoryPort } from '../ports/profile.repository.port.js';

export class GetOwnProfile {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly presenter: ProfilePresenter,
    private readonly accountNames: AccountNamePort,
  ) {}

  async execute(actor: Actor): Promise<OwnerProfileView> {
    const profile = await this.profiles.findByUserId(actor.userId);
    if (profile) return this.presenter.owner(profile);
    // Without a profile, the names of the account are already known.
    return this.presenter.empty(actor.userId, await this.accountNames.find(actor.userId));
  }
}
