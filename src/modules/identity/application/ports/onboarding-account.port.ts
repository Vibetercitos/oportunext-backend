import type { Actor } from '../../../../shared/domain/actor.js';

/** Public port for `onboarding`: when the actor's account started, if it is still valid. */
export abstract class OnboardingAccountPort {
  /** Creation date of an active account that matches the actor; null for admins or stale sessions. */
  abstract find(actor: Actor): Promise<Date | null>;
}
