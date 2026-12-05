/**
 * Kinds and origins of opportunities (ADR-023). `native` ones are published by
 * an organization and applied to in oXtunity; `external` ones come from an
 * official source and link to the official call.
 */
export const OPPORTUNITY_TYPES = [
  'volunteering',
  'scholarship',
  'fellowship',
  'internship',
  'summer_school',
  'exchange',
  'research',
  'event',
  'competition',
  'leadership',
] as const;
export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];

export const OPPORTUNITY_ORIGINS = ['native', 'external'] as const;
export type OpportunityOrigin = (typeof OPPORTUNITY_ORIGINS)[number];

export const FUNDING_LEVELS = ['full', 'partial', 'none'] as const;
export type Funding = (typeof FUNDING_LEVELS)[number];

export const STUDY_LEVELS = ['undergraduate', 'graduate', 'masters', 'doctorate', 'postdoc', 'professional'] as const;
export type StudyLevel = (typeof STUDY_LEVELS)[number];
