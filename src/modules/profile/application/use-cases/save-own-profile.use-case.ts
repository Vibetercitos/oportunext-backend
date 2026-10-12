import type { Clock } from '../../../../shared/application/clock.port.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import { Profile, type ProfileUpsertInput } from '../../domain/profile.js';
import { ProfilePresenter, type OwnerProfileView } from '../profile-presenter.js';
import type { ProfileRepositoryPort } from '../ports/profile.repository.port.js';

export class SaveOwnProfile {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly presenter: ProfilePresenter,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    input: ProfileUpsertInput,
  ): Promise<OwnerProfileView> {
    const existing = await this.profiles.findByUserId(actor.userId);
    if (existing) {
      existing.update(input, this.clock.now());
      await this.profiles.update(existing);
      return this.presenter.owner(existing);
    }

    const profile = Profile.create({
      id: crypto.randomUUID(),
      userId: actor.userId,
      input,
      now: this.clock.now(),
    });
    await this.profiles.insert(profile);
    return this.presenter.owner(profile);
  }
}
