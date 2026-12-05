import { vi } from 'vitest';
import type { OnboardingAccountPort } from '../../identity/application/ports/onboarding-account.port.js';
import type { ProfileCompletionPort } from '../../profile/application/ports/profile-completion.port.js';
import { initialProgress, type OnboardingProgress } from '../domain/onboarding.js';
import { OnboardingGuide } from './onboarding-guide.js';
import type { OnboardingRepository } from './ports/onboarding.repository.port.js';

describe('OnboardingGuide', () => {
  it('consulta sin mutar, conserva pasos al retomar y no confirma si falla un hito', async () => {
    const now = new Date('2026-12-01T00:00:00Z');
    const complete = vi.fn<ProfileCompletionPort['isComplete']>().mockResolvedValue(false);
    const accounts: OnboardingAccountPort = { find: async () => now };
    const profiles: ProfileCompletionPort = { isComplete: complete };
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
      complete.mockRestore();
    }
  });
});
