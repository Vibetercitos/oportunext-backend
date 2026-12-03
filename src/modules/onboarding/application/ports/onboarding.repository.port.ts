import type { OnboardingProgress, OnboardingScope } from '../../domain/onboarding.js';

export abstract class OnboardingRepository {
  abstract find(scope: OnboardingScope): Promise<OnboardingProgress | null>;
  abstract update<T>(scope: OnboardingScope, apply: (current: OnboardingProgress) => Promise<{ progress: OnboardingProgress; result: T }>): Promise<T>;
}
