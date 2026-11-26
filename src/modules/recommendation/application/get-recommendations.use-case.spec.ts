import type { Actor } from '../../../shared/domain/actor.js';
import { MODEL_VERSION } from '../domain/recommendation.js';
import {
  GetRecommendations,
  INCOMPLETE_PROFILE_WARNING,
  NO_PROFILE_WARNING,
} from './get-recommendations.use-case.js';
import {
  AppliedOpportunitiesPort,
  type CandidateList,
  CandidatesPort,
  type OpportunityCard,
  type RecommendationLogEntry,
  RecommendationLogPort,
  type VolunteerProfileData,
  VolunteerProfilePort,
} from './ports.js';

const actor: Actor = { userId: 'ana', role: 'volunteer', orgId: null };

function card(overrides: Partial<OpportunityCard> & { id: string }): OpportunityCard {
  return {
    title: `Convocatoria ${overrides.id}`,
    category: 'education',
    modality: 'in_person',
    timeSlots: ['weekends'],
    schedule: null,
    startDate: null,
    endDate: null,
    slots: null,
    skills: ['Tutoría'],
    organization: { id: `org-${overrides.id}`, name: 'Org' },
    place: null,
    point: null,
    coverImage: null,
    distanceKm: 5,
    publishedAt: new Date('2026-11-01'),
    ...overrides,
  };
}

class Profiles extends VolunteerProfilePort {
  constructor(private readonly data: VolunteerProfileData | null) { super(); }
  async findByUserId() { return this.data; }
}
class Candidates extends CandidatesPort {
  constructor(private readonly list: CandidateList) { super(); }
  async visibleFor() { return this.list; }
}
class Applied extends AppliedOpportunitiesPort {
  constructor(private readonly ids: string[] = []) { super(); }
  async idsFor() { return this.ids; }
}
class Log extends RecommendationLogPort {
  entries: RecommendationLogEntry[] = [];
  async record(entries: RecommendationLogEntry[]) { this.entries.push(...entries); }
}

const completeProfile: VolunteerProfileData = {
  skills: ['Tutoría'],
  interests: ['educacion'],
  availability: 'weekends',
  isComplete: true,
};

describe('GetRecommendations', () => {
  it('ordena por puntaje, quita las postuladas y las presenciales lejanas, y registra lo servido', async () => {
    const log = new Log();
    const useCase = new GetRecommendations(
      new Profiles(completeProfile),
      new Candidates({
        hasDistrict: true,
        items: [
          card({ id: 'match' }),
          card({ id: 'weekday', timeSlots: ['weekday_mornings'] }),
          card({ id: 'applied' }),
          card({ id: 'far', distanceKm: 120 }),
          card({ id: 'remote', modality: 'remote', distanceKm: null }),
        ],
      }),
      new Applied(['applied']),
      log,
    );

    const result = await useCase.execute(actor);

    expect(result.modelVersion).toBe(MODEL_VERSION);
    expect(result.profileComplete).toBe(true);
    expect(result.items.map((item) => item.opportunity.id)).toEqual(['match', 'remote', 'weekday']);
    expect(result.items[0].reasons).toContain('Coincide en Tutoría.');
    expect(result.items[2].warnings).toContain('El horario no coincide con tu disponibilidad.');
    expect(log.entries.map((entry) => entry.opportunityId)).toEqual(['match', 'remote', 'weekday']);
    expect(log.entries[0]).toMatchObject({ volunteerId: 'ana', modelVersion: MODEL_VERSION, score: result.items[0].score });
  });

  it('sin perfil no recomienda y pide completarlo', async () => {
    const log = new Log();
    const result = await new GetRecommendations(
      new Profiles(null),
      new Candidates({ hasDistrict: false, items: [card({ id: 'x' })] }),
      new Applied(),
      log,
    ).execute(actor);

    expect(result).toEqual({ modelVersion: MODEL_VERSION, profileComplete: false, warnings: [NO_PROFILE_WARNING], items: [] });
    expect(log.entries).toEqual([]);
  });

  it('con el perfil incompleto recomienda igual y advierte', async () => {
    const result = await new GetRecommendations(
      new Profiles({ ...completeProfile, isComplete: false }),
      new Candidates({ hasDistrict: true, items: [card({ id: 'x' })] }),
      new Applied(),
      new Log(),
    ).execute(actor);

    expect(result.warnings).toEqual([INCOMPLETE_PROFILE_WARNING]);
    expect(result.items).toHaveLength(1);
  });
});
