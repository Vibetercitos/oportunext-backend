import type { Clock } from '../../../../shared/application/clock.port.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import { Profile, type ProfileUpsertInput } from '../../domain/profile.js';
import { ProfilePresenter, type OwnerProfileView } from '../profile-presenter.js';
import type { AccountNamePort } from '../ports/account-name.port.js';
import type { ProfileRepositoryPort } from '../ports/profile.repository.port.js';

/**
 * Names are optional here: they belong to the account. If they come (as the
 * previous frontend sends them), they rename the account first.
 */
export type SaveOwnProfileInput = ProfileUpsertInput & {
  firstName?: string;
  lastName?: string;
};

export class SaveOwnProfile {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly presenter: ProfilePresenter,
    private readonly clock: Clock,
    private readonly accountNames: AccountNamePort,
  ) {}

  async execute(
    actor: Actor,
    input: SaveOwnProfileInput,
  ): Promise<OwnerProfileView> {
    const { firstName, lastName, ...profileInput } = input;
    const accountName =
      firstName !== undefined && lastName !== undefined
        ? await this.accountNames.rename(actor.userId, firstName, lastName)
        : await this.accountNames.find(actor.userId);

    const existing = await this.profiles.findByUserId(actor.userId);
    if (existing) {
      existing.update(profileInput, this.clock.now());
      if (accountName) existing.setAccountName(accountName);
      await this.profiles.update(existing);
      return this.presenter.owner(existing);
    }

    const profile = Profile.create({
      id: crypto.randomUUID(),
      userId: actor.userId,
      input: profileInput,
      accountName,
      now: this.clock.now(),
    });
    await this.profiles.insert(profile);
    return this.presenter.owner(profile);
  }
}
