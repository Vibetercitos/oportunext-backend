import type { Profile } from '../../domain/profile.js';

export abstract class ProfileRepositoryPort {
  abstract findByUserId(userId: string): Promise<Profile | null>;
  abstract insert(profile: Profile): Promise<void>;
  abstract update(profile: Profile): Promise<void>;
}
