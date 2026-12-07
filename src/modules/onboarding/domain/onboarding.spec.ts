import { allowedAction, initialProgress, transition, type OnboardingAction, type OnboardingScope } from './onboarding.js';

describe('Onboarding transitions', () => {
  function run(role: OnboardingScope['role']) {
    let progress = initialProgress();
    return (action: OnboardingAction, milestone = false) => {
      const result = transition(progress, role, action, { now: new Date(), milestone, welcomeEnabled: true });
      progress = result.progress;
      return result;
    };
  }

  it('reserves only once and keeps confirmed steps across dismissal and completion', () => {
    const act = run('volunteer');
    expect(act('claim_welcome').welcomeGranted).toBe(true);
    expect(act('claim_welcome').welcomeGranted).toBe(false);
    act('start');
    act('explore');
    act('dismiss');
    expect(act('reconcile', true).progress.status).toBe('dismissed');
    expect(act('resume', true).progress).toMatchObject({ status: 'completed', primary: 'completed', secondary: 'completed' });
    expect(act('acknowledge_completion').progress.acknowledgedAt).toBeInstanceOf(Date);
    expect(act('dismiss').progress.status).toBe('completed');
  });

  it('preserves the first review outcome and rejects other-role actions', () => {
    const act = run('manager');
    expect(allowedAction('manager', 'explore')).toBe(false);
    expect(allowedAction('volunteer', 'review_organization')).toBe(false);
    act('start');
    expect(act('skip_organization_review').progress.primary).toBe('omitted');
    expect(act('review_organization', true).progress).toMatchObject({ status: 'completed', primary: 'omitted' });
  });

  it('keeps the guided position separate from business milestones', () => {
    const act = run('volunteer');
    act('tour_resume');
    act('tour_next');
    act('tour_next');
    expect(act('tour_pause').progress).toMatchObject({ tourStep: 2, tourPaused: true, primary: 'pending', secondary: 'pending' });
    expect(act('tour_next').progress.tourStep).toBe(2);
    act('tour_resume');
    act('tour_next');
    expect(act('tour_finish').progress).toMatchObject({ tourStep: 3, tourPaused: true, tourFinishedAt: expect.any(Date) });
    expect(act('tour_back').progress.tourStep).toBe(3);
  });
});
