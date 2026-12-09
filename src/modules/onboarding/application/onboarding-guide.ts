import type { Clock } from '../../../shared/application/clock.port.js';
import type { Actor } from '../../../shared/domain/actor.js';
import { ForbiddenError } from '../../../shared/domain/application-error.js';
import type { OnboardingAccountPort } from '../../identity/application/ports/onboarding-account.port.js';
import type { OrganizationOpportunityMilestone } from '../../opportunity/application/ports/organization-opportunity-milestone.port.js';
import type { ProfileCompletionPort } from '../../profile/application/ports/profile-completion.port.js';
import { allowedAction, initialProgress, transition, welcomeEligible, type OnboardingAction, type OnboardingProgress, type OnboardingScope } from '../domain/onboarding.js';
import { welcomeEnabledFor } from '../domain/welcome.js';
import type { OnboardingRepository } from './ports/onboarding.repository.port.js';

function present(role: OnboardingScope['role'], progress: OnboardingProgress, enabled: boolean) {
  return {
    role, status: progress.status, welcomeEligible: welcomeEligible(progress, enabled),
    tourStep: progress.tourStep, tourPaused: progress.tourPaused, tourFinished: progress.tourFinishedAt !== null,
    completionPending: progress.status === 'completed' && progress.acknowledgedAt === null,
    steps: role === 'volunteer'
      ? { volunteer_profile: progress.primary, explore_opportunities: progress.secondary }
      : { organization_profile: progress.primary, first_opportunity: progress.secondary },
  };
}

export class OnboardingGuide {
  constructor(
    private readonly accounts: OnboardingAccountPort,
    private readonly profiles: ProfileCompletionPort,
    private readonly opportunities: OrganizationOpportunityMilestone,
    private readonly repository: OnboardingRepository,
    private readonly clock: Clock,
    private readonly cutoff?: string,
  ) {}

  private async access(actor: Actor) {
    const { role, orgId, userId } = actor;
    const createdAt = await this.accounts.find(actor);
    if (!createdAt) throw new ForbiddenError();
    const scope: OnboardingScope = role === 'volunteer' && orgId === null
      ? { role, orgId, userId }
      : role === 'manager' && orgId ? { role, orgId, userId } : (() => { throw new ForbiddenError(); })();
    return { scope, enabled: welcomeEnabledFor(createdAt, this.cutoff) };
  }

  async get(actor: Actor) {
    const { scope, enabled } = await this.access(actor);
    return present(scope.role, await this.repository.find(scope) ?? initialProgress(), enabled);
  }

  async act(actor: Actor, action: OnboardingAction) {
    const { scope, enabled } = await this.access(actor);
    if (!allowedAction(scope.role, action)) throw new ForbiddenError();
    return this.repository.update(scope, async (current) => {
      const shouldRead = action === 'resume' && current.status !== 'completed'
        || action === 'start' && current.status === 'not_started'
        || current.status === 'in_progress' && ['start', 'reconcile', 'explore', 'review_organization', 'skip_organization_review'].includes(action);
      const milestone = shouldRead && (scope.role === 'volunteer'
        ? await this.profiles.isComplete(scope.userId)
        : await this.opportunities.exists(scope.orgId));
      const { progress, welcomeGranted } = transition(current, scope.role, action, {
        now: this.clock.now(), milestone, welcomeEnabled: enabled,
      });
      const view = present(scope.role, progress, enabled);
      return { progress, result: welcomeGranted === undefined ? view : { ...view, welcomeGranted } };
    });
  }
}
