import type { Clock } from '../../../shared/application/clock.port.js';
import type { Actor } from '../../../shared/domain/actor.js';
import { NotFoundError } from '../../../shared/domain/application-error.js';
import { MarkRecommendationClicked } from './mark-recommendation-clicked.use-case.js';
import { RecommendationFeedbackPort } from './ports.js';

const actor: Actor = { userId: 'ana', role: 'volunteer', orgId: null };
const now = new Date('2026-11-26T12:00:00Z');
const clock: Clock = { now: () => now };

/** In-memory rows: id → owner and first click. */
class Feedback extends RecommendationFeedbackPort {
  rows = new Map<string, { volunteerId: string; clickedAt: Date | null }>([
    ['mine', { volunteerId: 'ana', clickedAt: null }],
    ['clicked', { volunteerId: 'ana', clickedAt: new Date('2026-11-20') }],
    ['other', { volunteerId: 'luis', clickedAt: null }],
  ]);
  async markClicked(id: string, volunteerId: string, at: Date) {
    const row = this.rows.get(id);
    if (!row || row.volunteerId !== volunteerId || row.clickedAt) return false;
    row.clickedAt = at;
    return true;
  }
  async existsFor(id: string, volunteerId: string) {
    return this.rows.get(id)?.volunteerId === volunteerId;
  }
}

describe('MarkRecommendationClicked', () => {
  it('guarda el primer clic de una recomendación propia', async () => {
    const feedback = new Feedback();
    await new MarkRecommendationClicked(feedback, clock).execute(actor, 'mine');
    expect(feedback.rows.get('mine')?.clickedAt).toEqual(now);
  });

  it('un clic repetido no falla y conserva el primero', async () => {
    const feedback = new Feedback();
    await expect(new MarkRecommendationClicked(feedback, clock).execute(actor, 'clicked')).resolves.toBeUndefined();
    expect(feedback.rows.get('clicked')?.clickedAt).toEqual(new Date('2026-11-20'));
  });

  it('la recomendación de otro voluntario o inexistente no se encuentra y no cambia', async () => {
    const feedback = new Feedback();
    const useCase = new MarkRecommendationClicked(feedback, clock);
    await expect(useCase.execute(actor, 'other')).rejects.toBeInstanceOf(NotFoundError);
    await expect(useCase.execute(actor, 'missing')).rejects.toBeInstanceOf(NotFoundError);
    expect(feedback.rows.get('other')?.clickedAt).toBeNull();
  });
});
