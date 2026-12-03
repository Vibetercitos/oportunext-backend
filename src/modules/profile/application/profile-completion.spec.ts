import { vi } from 'vitest';
import type { Profile } from '../domain/profile.js';
import { ProfileCompletion } from './profile-completion.js';
import { ProfilePresenter } from './profile-presenter.js';
import { InMemoryProfileFileStorage } from '../infrastructure/out/storage/in-memory-profile-file-storage.js';

describe('ProfileCompletion', () => {
  it('uses the same domain result as the profile presenter', async () => {
    const presenter = new ProfilePresenter(new InMemoryProfileFileStorage());
    const repo = { findByUserId: vi.fn<() => Promise<Profile | null>>(), insert: vi.fn(), update: vi.fn() };
    const completion = new ProfileCompletion(repo);
    repo.findByUserId.mockResolvedValue(null);
    expect(await completion.isComplete('user')).toBe(presenter.empty('user').isComplete);
    for (const isComplete of [false, true]) {
      repo.findByUserId.mockResolvedValue({ isComplete } as Profile);
      expect(await completion.isComplete('user')).toBe(isComplete);
    }
  });
});
