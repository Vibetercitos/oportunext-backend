import type { Clock } from '../../../shared/application/clock.port.js';
import type { Actor } from '../../../shared/domain/actor.js';
import { NotFoundError } from '../../../shared/domain/application-error.js';
import type { RecommendationFeedbackPort } from './ports.js';

/**
 * Records that the volunteer opened one of their recommendations (implicit
 * feedback, ADR-018). Only the first click counts; repeating it is a no-op.
 * Another volunteer's recommendation answers not found, so it does not reveal
 * that it exists.
 */
export class MarkRecommendationClicked {
  constructor(
    private readonly feedback: RecommendationFeedbackPort,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, recommendationId: string): Promise<void> {
    if (await this.feedback.markClicked(recommendationId, actor.userId, this.clock.now())) return;
    if (!(await this.feedback.existsFor(recommendationId, actor.userId))) throw new NotFoundError('Recommendation');
  }
}
