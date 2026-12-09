export const ONBOARDING_ACTIONS = [
  'claim_welcome', 'start', 'resume', 'dismiss', 'reconcile', 'explore',
  'review_organization', 'skip_organization_review', 'acknowledge_completion',
  'tour_resume', 'tour_pause', 'tour_next', 'tour_back', 'tour_finish',
] as const;
export type OnboardingAction = typeof ONBOARDING_ACTIONS[number];
export type OnboardingScope = { userId: string } & (
  { role: 'volunteer'; orgId: null } | { role: 'manager'; orgId: string }
);
export type StepState = 'pending' | 'completed' | 'omitted';
export interface OnboardingProgress {
  status: 'not_started' | 'in_progress' | 'dismissed' | 'completed';
  primary: StepState;
  secondary: 'pending' | 'completed';
  welcomeClaimedAt: Date | null;
  completedAt: Date | null;
  acknowledgedAt: Date | null;
  tourStep: number;
  tourPaused: boolean;
  tourFinishedAt: Date | null;
}

export function initialProgress(): OnboardingProgress {
  return { status: 'not_started', primary: 'pending', secondary: 'pending',
    welcomeClaimedAt: null, completedAt: null, acknowledgedAt: null,
    tourStep: 0, tourPaused: true, tourFinishedAt: null };
}

export function allowedAction(role: OnboardingScope['role'], action: OnboardingAction): boolean {
  if (action === 'explore') return role === 'volunteer';
  if (action === 'review_organization' || action === 'skip_organization_review') return role === 'manager';
  return true;
}

export function welcomeEligible(progress: OnboardingProgress, enabled: boolean): boolean {
  return enabled && progress.status === 'not_started' && progress.welcomeClaimedAt === null;
}

export function transition(
  previous: OnboardingProgress, role: OnboardingScope['role'], action: OnboardingAction,
  input: { now: Date; welcomeEnabled: boolean; milestone: boolean },
): { progress: OnboardingProgress; welcomeGranted?: boolean } {
  const progress = { ...previous };
  if (action === 'claim_welcome') {
    const welcomeGranted = welcomeEligible(progress, input.welcomeEnabled);
    if (welcomeGranted) progress.welcomeClaimedAt = input.now;
    return { progress, welcomeGranted };
  }
  if (action.startsWith('tour_')) {
    if (progress.tourFinishedAt) return { progress };
    if (action === 'tour_resume') progress.tourPaused = false;
    if (action === 'tour_pause') progress.tourPaused = true;
    if (action === 'tour_next' && !progress.tourPaused) progress.tourStep = Math.min(3, progress.tourStep + 1);
    if (action === 'tour_back' && !progress.tourPaused) progress.tourStep = Math.max(0, progress.tourStep - 1);
    if (action === 'tour_finish' && !progress.tourPaused && progress.tourStep === 3) {
      progress.tourFinishedAt = input.now;
      progress.tourPaused = true;
    }
    return { progress };
  }
  if (!allowedAction(role, action)) return { progress };
  if (progress.status === 'completed') {
    if (action === 'acknowledge_completion') progress.acknowledgedAt ??= input.now;
    return { progress };
  }
  if (action === 'acknowledge_completion') return { progress };
  if (action === 'dismiss') {
    progress.status = 'dismissed';
    return { progress };
  }
  if (action === 'start' && progress.status === 'not_started' || action === 'resume') {
    progress.status = 'in_progress';
  }
  if (progress.status !== 'in_progress') return { progress };
  if (role === 'volunteer') {
    if (input.milestone) progress.primary = 'completed';
    if (action === 'explore') progress.secondary = 'completed';
  } else {
    if (input.milestone) progress.secondary = 'completed';
    if (progress.primary === 'pending') {
      if (action === 'review_organization') progress.primary = 'completed';
      if (action === 'skip_organization_review') progress.primary = 'omitted';
    }
  }
  if (progress.primary !== 'pending' && progress.secondary === 'completed') {
    progress.status = 'completed';
    progress.completedAt = input.now;
  }
  return { progress };
}
