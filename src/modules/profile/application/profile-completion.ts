import { ProfileCompletionPort } from './ports/profile-completion.port.js';
import type { ProfileRepositoryPort } from './ports/profile.repository.port.js';

export class ProfileCompletion extends ProfileCompletionPort {
  constructor(private readonly profiles: ProfileRepositoryPort) {
    super();
  }

  async isComplete(userId: string): Promise<boolean> {
    return (await this.profiles.findByUserId(userId))?.isComplete ?? false;
  }
}
