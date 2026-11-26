/** Version of the weights and rules; stored with every served recommendation. */
export const MODEL_VERSION = 'content-v1';

/** Weights of each component; they add up to 1 (ADR-018, add-matching design). */
export const WEIGHTS = {
  skills: 0.42,
  cause: 0.23,
  schedule: 0.2,
  distance: 0.15,
} as const;

/** In-person or hybrid opportunities farther than this are not candidates. */
export const MAX_DISTANCE_KM = 50;
export const MIN_SCORE = 20;
export const MAX_PER_ORGANIZATION = 2;
export const MAX_RECOMMENDATIONS = 10;

/** Profile interests are stored in Spanish; opportunity categories in English. */
export const INTEREST_TO_CATEGORY: Record<string, string> = {
  educacion: 'education',
  medio_ambiente: 'environment',
  salud: 'health',
  cultura: 'culture',
  alimentacion: 'food',
};

export const CATEGORY_LABELS: Record<string, string> = {
  education: 'Educación',
  environment: 'Medio ambiente',
  health: 'Salud',
  culture: 'Cultura',
  animals: 'Animales',
  food: 'Alimentación',
};

export const AVAILABILITY_LABELS: Record<string, string> = {
  weekday_mornings: 'de lunes a viernes por la mañana',
  weekday_afternoons: 'de lunes a viernes por la tarde',
  weekday_evenings: 'de lunes a viernes por la noche',
  weekends: 'los fines de semana',
};

export interface VolunteerSnapshot {
  userId: string;
  skills: string[];
  interests: string[];
  /** One of the profile's availability options, `flexible` included. */
  availability: string | null;
  /** Whether a distance to the profile's district could be computed. */
  hasDistrict: boolean;
  isComplete: boolean;
}

export interface CandidateOpportunity {
  id: string;
  organizationId: string;
  category: string | null;
  modality: 'in_person' | 'hybrid' | 'remote' | null;
  timeSlots: string[];
  skills: string[];
  /** Kilometers to the profile's district; null when it is unknown. */
  distanceKm: number | null;
}

export interface ScoreComponents {
  skills: number;
  cause: number;
  schedule: number;
  distance: number;
}

export interface ScoredOpportunity {
  candidate: CandidateOpportunity;
  score: number;
  components: ScoreComponents;
  /** Opportunity skills that share a word with the profile's skills. */
  matchedSkills: string[];
  /** Opportunity skills that share no word with the profile's skills. */
  missingSkills: string[];
}

export interface Explanation {
  reasons: string[];
  warnings: string[];
}
