import type { OpportunitySummaryView } from '../use-cases/opportunity-search.use-cases.js';

export interface VolunteerCatalog {
  /** Whether distances were measured from the district in the volunteer's profile. */
  hasDistrict: boolean;
  /** Native opportunities only: recommendations cover what is applied to in oXtunity. */
  items: (OpportunitySummaryView & { organization: { id: string; name: string } })[];
}

/**
 * Public read port for `recommendation`: what a volunteer can see today. With
 * a district in the profile, in-person and hybrid ones come only within
 * `radiusKm` and with their distance; remote ones always come.
 */
export abstract class OpportunityCatalogPort {
  abstract visibleFor(userId: string, radiusKm: 50): Promise<VolunteerCatalog>;
}
