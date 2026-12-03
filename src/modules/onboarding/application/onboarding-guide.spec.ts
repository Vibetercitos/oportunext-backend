import { vi } from 'vitest';
import { OnboardingAccount } from '../../identity/application/onboarding-account.js';
import { ProfileCompletion } from '../../profile/application/profile-completion.js';
import { initialProgress, type OnboardingProgress } from '../domain/onboarding.js';
import { OnboardingGuide } from './onboarding-guide.js';
import type { OnboardingRepository } from './ports/onboarding.repository.port.js';

describe('OnboardingGuide', () => {
  it('consulta sin mutar, conserva pasos al retomar y no confirma si falla un hito', async () => {
    const now = new Date('2026-12-01T00:00:00Z');
    const account = vi.spyOn(OnboardingAccount.prototype, 'find').mockResolvedValue(now);
    const complete = vi.spyOn(ProfileCompletion.prototype, 'isComplete').mockResolvedValue(false);
    const accounts = Object.create(OnboardingAccount.prototype) as OnboardingAccount;
    const profiles = Object.create(ProfileCompletion.prototype) as ProfileCompletion;
    let stored: OnboardingProgress | null = null;
    const repository: OnboardingRepository = {
      find: async () => stored,
      async update(_scope, apply) {
        const { progress, result } = await apply(stored ?? initialProgress());
        stored = progress;
        return result;
      },
    };
    const guide = new OnboardingGuide(accounts, profiles, { exists: async () => false }, repository, { now: () => now }, now.toISOString());
    const actor = { userId: 'ana', role: 'volunteer', orgId: null } as const;
    try {
      expect(await guide.get(actor)).toMatchObject({ status: 'not_started', welcomeEligible: true });
      expect(stored).toBeNull();
      await guide.act(actor, 'start');
      await guide.act(actor, 'explore');
      await guide.act(actor, 'dismiss');
      complete.mockRejectedValueOnce(new Error('read failed'));
      await expect(guide.act(actor, 'resume')).rejects.toThrow('read failed');
      expect(await guide.get(actor)).toMatchObject({ status: 'dismissed', steps: { explore_opportunities: 'completed' } });
      complete.mockResolvedValue(true);
      expect(await guide.act(actor, 'resume')).toMatchObject({ status: 'completed', steps: { volunteer_profile: 'completed', explore_opportunities: 'completed' } });
    } finally {
      account.mockRestore();
      complete.mockRestore();
    }
  });
});
