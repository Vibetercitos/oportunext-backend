import type { ProfileRepositoryPort } from './ports/profile.repository.port.js';

export class ProfileCompletion {
  constructor(private readonly profiles: ProfileRepositoryPort) {}

  async isComplete(userId: string): Promise<boolean> {
    return (await this.profiles.findByUserId(userId))?.isComplete ?? false;
  }
}
