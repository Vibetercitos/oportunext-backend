import type { OnboardingProgress } from '../../domain/onboarding.js';
import type { OnboardingOrmEntity } from './onboarding.orm.entity.js';

export function toProgress(row: OnboardingOrmEntity): OnboardingProgress {
  const { status, primary, secondary, welcomeClaimedAt, completedAt, acknowledgedAt, tourStep, tourPaused, tourFinishedAt } = row;
  return { status, primary, secondary, welcomeClaimedAt, completedAt, acknowledgedAt, tourStep, tourPaused, tourFinishedAt };
}
