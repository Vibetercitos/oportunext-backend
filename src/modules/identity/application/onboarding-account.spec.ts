import { vi } from 'vitest';
import type { Actor } from '../../../shared/domain/actor.js';
import type { Organization } from '../domain/organization.js';
import type { User } from '../domain/user.js';
import { OnboardingAccount } from './onboarding-account.js';
import type { OrganizationRepositoryPort } from './ports/organization.repository.port.js';
import type { UserRepositoryPort } from './ports/user.repository.port.js';

describe('OnboardingAccount', () => {
  const actor: Actor = { userId: 'user', role: 'manager', orgId: 'current' };
  const createdAt = new Date('2026-12-01T00:00:00Z');

  function setup(organizationId: string, isActive = true, organizationActive = true) {
    const users = { findById: vi.fn().mockResolvedValue({
      isActive, role: 'manager', organizationId, toProps: () => ({ createdAt }),
    } as User) };
    const organizations = { findById: vi.fn().mockResolvedValue({ isActive: organizationActive } as Organization) };
    return new OnboardingAccount(users as unknown as UserRepositoryPort, organizations as unknown as OrganizationRepositoryPort);
  }

  it('returns the creation date only for an active account in its current active organization', async () => {
    await expect(setup('current').find(actor)).resolves.toEqual(createdAt);
    await expect(setup('another').find(actor)).resolves.toBeNull();
    await expect(setup('current', false).find(actor)).resolves.toBeNull();
    await expect(setup('current', true, false).find(actor)).resolves.toBeNull();
    await expect(setup('current').find({ ...actor, role: 'admin' })).resolves.toBeNull();
  });
});
