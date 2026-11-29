import { ContentScorer, isWithinReach } from './content-scorer.js';
import { ExplanationBuilder, joinSpanish } from './explanation-builder.js';
import { MatchRanker } from './match-ranker.js';
import type { CandidateOpportunity, ScoredOpportunity, VolunteerSnapshot } from './recommendation.js';
import { cosine, inverseDocumentFrequency, tokenize, weigh } from './tf-idf.js';

const ana: VolunteerSnapshot = {
  userId: 'ana',
  skills: ['Tutoría'],
  interests: ['education'],
  availability: 'weekends',
  hasDistrict: true,
  isComplete: true,
};

function candidate(overrides: Partial<CandidateOpportunity>): CandidateOpportunity {
  return {
    id: overrides.id ?? 'opp',
    organizationId: 'org',
    category: 'education',
    modality: 'in_person',
    timeSlots: ['weekends'],
    skills: ['Tutoría'],
    distanceKm: 6,
    ...overrides,
  };
}

describe('TF-IDF', () => {
  it('normaliza tildes (también la ñ) y mayúsculas, y quita palabras vacías', () => {
    expect(tokenize('Trabajo con NIÑOS y Enseñanza')).toEqual(['trabajo', 'ninos', 'ensenanza']);
  });

  it('la similitud es 1 con los mismos términos y 0 sin términos en común', () => {
    const idf = inverseDocumentFrequency([['tutoria'], ['cocina']]);
    expect(cosine(weigh(['tutoria'], idf, 2), weigh(['tutoria'], idf, 2))).toBeCloseTo(1);
    expect(cosine(weigh(['tutoria'], idf, 2), weigh(['cocina'], idf, 2))).toBe(0);
  });
});

describe('ContentScorer', () => {
  it('reproduce el caso del diseño: fallar el horario pesa como fallar la causa', () => {
    const scored = new ContentScorer().score(ana, [
      candidate({ id: 'A' }),
      candidate({ id: 'B', timeSlots: ['weekday_mornings'] }),
      candidate({ id: 'C', skills: ['Cocina'] }),
      candidate({ id: 'D', category: 'environment' }),
    ]);
    expect(Object.fromEntries(scored.map((item) => [item.candidate.id, item.score]))).toEqual({
      A: 98,
      B: 78,
      C: 56,
      D: 75,
    });
  });

  it('el interés por animales suma en la causa (content-v1 no lo reconocía)', () => {
    const [animals, other] = new ContentScorer().score(
      { ...ana, interests: ['animals'] },
      [candidate({ id: 'A', category: 'animals' }), candidate({ id: 'B', category: 'education' })],
    );
    expect(animals.components.cause).toBe(1);
    expect(other.components.cause).toBe(0);
    expect(animals.score - other.score).toBe(23);
    expect(new ExplanationBuilder().explain({ ...ana, interests: ['animals'] }, animals).reasons).toContain(
      'Es de Animales, una causa que te interesa.',
    );
  });

  it('entiende también los intereses guardados con los códigos anteriores en español', () => {
    const [item] = new ContentScorer().score({ ...ana, interests: ['educacion'] }, [candidate({})]);
    expect(item.components.cause).toBe(1);
  });

  it('compara los intereses con la categoría y separa habilidades en común y faltantes', () => {
    const [item] = new ContentScorer().score(
      { ...ana, interests: ['environment'] },
      [candidate({ category: 'environment', skills: ['Tutoría escolar', 'Primeros auxilios'] })],
    );
    expect(item.components.cause).toBe(1);
    expect(item.matchedSkills).toEqual(['Tutoría escolar']);
    expect(item.missingSkills).toEqual(['Primeros auxilios']);
  });

  it('disponibilidad flexible coincide con cualquier horario; sin franjas cuenta a medias', () => {
    const scorer = new ContentScorer();
    const [flexible] = scorer.score({ ...ana, availability: 'flexible' }, [candidate({ timeSlots: ['weekday_evenings'] })]);
    const [noSlots] = scorer.score(ana, [candidate({ timeSlots: [] })]);
    expect(flexible.components.schedule).toBe(1);
    expect(noSlots.components.schedule).toBe(0.5);
  });

  it('una virtual vale 0,7 en distancia y una presencial sin distrito en el perfil 0,5', () => {
    const scorer = new ContentScorer();
    const [remote] = scorer.score(ana, [candidate({ modality: 'remote', distanceKm: null })]);
    const [unknown] = scorer.score(ana, [candidate({ distanceKm: null })]);
    expect(remote.components.distance).toBe(0.7);
    expect(unknown.components.distance).toBe(0.5);
  });

  it('descarta presenciales a más de 50 km pero nunca las virtuales', () => {
    expect(isWithinReach(candidate({ distanceKm: 51 }))).toBe(false);
    expect(isWithinReach(candidate({ distanceKm: 50 }))).toBe(true);
    expect(isWithinReach(candidate({ modality: 'remote', distanceKm: 300 }))).toBe(true);
    expect(isWithinReach(candidate({ distanceKm: null }))).toBe(true);
  });
});

describe('MatchRanker', () => {
  const scoredItem = (id: string, score: number, organizationId = id): ScoredOpportunity => ({
    candidate: candidate({ id, organizationId }),
    score,
    components: { skills: 0, cause: 0, schedule: 0, distance: 0 },
    matchedSkills: [],
    missingSkills: [],
  });

  it('ordena de mayor a menor y descarta los puntajes menores a 20', () => {
    const ranked = new MatchRanker().rank([scoredItem('a', 40), scoredItem('b', 90), scoredItem('c', 19)]);
    expect(ranked.map((item) => item.candidate.id)).toEqual(['b', 'a']);
  });

  it('incluye como máximo 2 de una misma organización y hasta 10 en total', () => {
    const sameOrg = [95, 90, 85].map((score, i) => scoredItem(`x${i}`, score, 'org-x'));
    const others = Array.from({ length: 12 }, (_, i) => scoredItem(`o${i}`, 50 - i));
    const ranked = new MatchRanker().rank([...sameOrg, ...others]);
    expect(ranked).toHaveLength(10);
    expect(ranked.filter((item) => item.candidate.organizationId === 'org-x').map((item) => item.candidate.id)).toEqual(['x0', 'x1']);
  });
});

describe('ExplanationBuilder', () => {
  it('nombra habilidades, causa, horario y distancia cuando pesaron', () => {
    const [item] = new ContentScorer().score(ana, [candidate({ distanceKm: 3.4 })]);
    expect(new ExplanationBuilder().explain(ana, item)).toEqual({
      reasons: [
        'Coincide en Tutoría.',
        'Es de Educación, una causa que te interesa.',
        'Es los fines de semana, cuando tienes disponibilidad.',
        'Está a 3 km de tu distrito.',
      ],
      warnings: [],
    });
  });

  it('advierte del horario y de las habilidades que faltan, sin inventar razones', () => {
    const [item] = new ContentScorer().score(ana, [
      candidate({ category: 'health', timeSlots: ['weekday_mornings'], skills: ['Primeros auxilios'], modality: 'remote', distanceKm: null }),
    ]);
    expect(new ExplanationBuilder().explain(ana, item)).toEqual({
      reasons: ['Es virtual.'],
      warnings: ['El horario no coincide con tu disponibilidad.', 'Pide habilidades que no están en tu perfil: Primeros auxilios.'],
    });
  });

  it('une listas en español', () => {
    expect(joinSpanish(['A'])).toBe('A');
    expect(joinSpanish(['A', 'B'])).toBe('A y B');
    expect(joinSpanish(['A', 'B', 'C'])).toBe('A, B y C');
  });
});
