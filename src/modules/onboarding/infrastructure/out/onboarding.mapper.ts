import type { OnboardingProgress } from '../../domain/onboarding.js';
import type { OnboardingOrmEntity } from './onboarding.orm.entity.js';

export function toProgress(row: OnboardingOrmEntity): OnboardingProgress {
  const { status, primary, secondary, welcomeClaimedAt, completedAt, acknowledgedAt } = row;
  return { status, primary, secondary, welcomeClaimedAt, completedAt, acknowledgedAt };
}
