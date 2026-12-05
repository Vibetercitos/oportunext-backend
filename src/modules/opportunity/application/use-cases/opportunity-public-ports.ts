import type { Clock } from '../../../../shared/application/clock.port.js';
import { MAX_PAGE_SIZE } from '../../../../shared/application/pagination.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { LocationPort } from '../../../location/application/ports/location.port.js';
import { limaDate, type RemovalOrigin } from '../../domain/opportunity.js';
import {
  OpportunityCatalogPort,
  type VolunteerCatalog,
} from '../ports/opportunity-catalog.port.js';
import type { OpportunityImageStoragePort } from '../ports/opportunity-image-storage.port.js';
import type {
  OpportunitySearchPort,
  SearchCriteria,
} from '../ports/opportunity-search.port.js';
import {
  type OpportunityForApplication,
  OpportunityPort,
  OpportunityRemovalPort,
} from '../ports/opportunity.port.js';
import type { OpportunityRepositoryPort } from '../ports/opportunity.repository.port.js';
import type { VolunteerLocationPort } from '../ports/volunteer-location.port.js';
import { presentSummary } from './opportunity-search.use-cases.js';

export class OpportunityDirectory extends OpportunityPort {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly clock: Clock,
  ) {
    super();
  }

  async findForApplication(
    id: string,
  ): Promise<OpportunityForApplication | null> {
    const opportunity = await this.opportunities.findById(id);
    if (!opportunity) return null;
    const now = this.clock.now();
    return {
      id: opportunity.id,
      organizationId: opportunity.organizationId,
      title: opportunity.title,
      status: opportunity.statusAt(now),
      acceptsApplications: opportunity.acceptsApplicationsAt(now),
    };
  }
}

/** "Dar de baja": run by `moderacion` after a confirmed report or an admin decision. */
export class RemoveOpportunity extends OpportunityRemovalPort {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly clock: Clock,
  ) {
    super();
  }

  async remove(
    id: string,
    params: { reason: string; origin: RemovalOrigin; actorId: string },
  ): Promise<void> {
    const opportunity = await this.opportunities.findById(id);
    if (!opportunity) throw new NotFoundError('Opportunity');
    opportunity.remove(params, this.clock.now());
    await this.opportunities.update(opportunity);
  }
}

/**
 * What a volunteer can see today, for `recommendation`: same visibility rules
 * as the search. With a district in the profile, in-person and hybrid ones
 * within the radius (with distance) plus every remote one; without it, all.
 */
export class VolunteerOpportunityCatalog extends OpportunityCatalogPort {
  constructor(
    private readonly search: OpportunitySearchPort,
    private readonly volunteers: VolunteerLocationPort,
    private readonly locations: LocationPort,
    private readonly storage: OpportunityImageStoragePort,
    private readonly clock: Clock,
  ) {
    super();
  }

  async visibleFor(userId: string, radiusKm: 50): Promise<VolunteerCatalog> {
    const names = await this.volunteers.districtOf(userId);
    const district = names ? await this.locations.findDistrictByNames(names) : null;
    const point = district?.referencePoint ?? null;
    const base: SearchCriteria = {
      text: null,
      categories: [],
      modalities: [],
      timeSlots: [],
      from: null,
      to: null,
      area: null,
      includeRemote: false,
      near: null,
      today: limaDate(this.clock.now()),
      page: 1,
      pageSize: MAX_PAGE_SIZE,
      origin: 'native',
    };
    const present = (items: Parameters<typeof presentSummary>[1][]) =>
      items
        .map((item) => presentSummary(this.storage, item))
        .filter((item): item is VolunteerCatalog['items'][number] => item.organization !== null);

    if (!point) {
      const all = await this.search.search(base);
      return { hasDistrict: false, items: present(all.items) };
    }
    const [nearby, remote] = await Promise.all([
      this.search.search({ ...base, near: { point, radiusKm } }),
      this.search.search({ ...base, modalities: ['remote'] }),
    ]);
    return { hasDistrict: true, items: present([...nearby.items, ...remote.items]) };
  }
}
