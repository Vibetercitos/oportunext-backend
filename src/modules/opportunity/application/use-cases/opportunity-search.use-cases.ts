import type { OpportunityType } from '../../domain/opportunity-kind.js';
import type { OpportunityField } from '../../domain/opportunity-field.js';
import type { Clock } from '../../../../shared/application/clock.port.js';
import type { Page } from '../../../../shared/application/pagination.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/application-error.js';
import type { LocationPort } from '../../../location/application/ports/location.port.js';
import { ProfileLocationMissingError } from '../../domain/errors.js';
import {
  limaDate,
  type OpportunityCategory,
  type OpportunityModality,
  type TimeSlot,
} from '../../domain/opportunity.js';
import {
  QUERY_EMBEDDING_TIMEOUT_MS,
  queryText,
  SEMANTIC_CANDIDATES,
  SEMANTIC_MIN_SIMILARITY,
} from '../../domain/semantic-search.js';
import type { EmbeddingPort } from '../ports/embedding.port.js';
import type { OpportunityImageStoragePort } from '../ports/opportunity-image-storage.port.js';
import {
  type GeoPoint,
  type OpportunityDetailRecord,
  type OpportunitySearchPort,
  type OpportunitySummaryRecord,
  SEARCH_RADII_KM,
  type SearchCriteria,
  type SearchRadiusKm,
  type SemanticQuery,
} from '../ports/opportunity-search.port.js';
import type { VolunteerLocationPort } from '../ports/volunteer-location.port.js';

/** Where "cerca de mí" measures from. */
export interface ReferenceQuery {
  near?: 'here' | 'profile';
  lat?: number;
  lng?: number;
}

export interface SearchQuery extends ReferenceQuery {
  q?: string;
  category?: OpportunityCategory[];
  modality?: OpportunityModality[];
  type?: OpportunityType[];
  field?: OpportunityField[];
  timeSlot?: TimeSlot[];
  from?: string;
  to?: string;
  deadlineFrom?: string;
  deadlineTo?: string;
  department?: string;
  province?: string;
  district?: string;
  includeRemote?: boolean;
  radiusKm?: number;
  page: number;
  pageSize: number;
}

export interface Reference extends GeoPoint {
  source: 'browser' | 'profile';
  /** "Wanchaq, Cusco" for a profile district; null for the browser. */
  place: string | null;
}

/** `OpportunitySummary` of the API contract. */
export interface OpportunitySummaryView extends Omit<
  OpportunitySummaryRecord,
  'coverPublicId'
> {
  coverImage: { url: string } | null;
}

export interface OpportunityDetailView extends Omit<
  OpportunityDetailRecord,
  'coverPublicId' | 'galleryPublicIds'
> {
  coverImage: { url: string } | null;
  gallery: { url: string }[];
}

export type SearchResult = Page<OpportunitySummaryView> & {
  reference: Reference | null;
};

/**
 * Browser location as given (never stored), or the central point of the
 * district written in the volunteer's profile (signed-in visitors only).
 */
export class ReferenceResolver {
  constructor(
    private readonly volunteers: VolunteerLocationPort,
    private readonly locations: LocationPort,
  ) {}

  async resolve(
    actor: Actor | null,
    query: ReferenceQuery,
  ): Promise<Reference | null> {
    if (query.near === 'here') {
      if (query.lat === undefined || query.lng === undefined) {
        throw new ValidationError([
          { field: 'lat', message: 'Required with near=here' },
        ]);
      }
      return { lat: query.lat, lng: query.lng, source: 'browser', place: null };
    }
    if (query.near === 'profile') {
      // An anonymous visitor has no profile, so no district to start from.
      if (!actor) throw new ProfileLocationMissingError();
      const names = await this.volunteers.districtOf(actor.userId);
      const district = names
        ? await this.locations.findDistrictByNames(names)
        : null;
      if (!district?.referencePoint) throw new ProfileLocationMissingError();
      return {
        ...district.referencePoint,
        source: 'profile',
        place: `${district.name}, ${district.province.name}`,
      };
    }
    return null;
  }
}

export function presentSummary(
  storage: OpportunityImageStoragePort,
  { coverPublicId, ...record }: OpportunitySummaryRecord,
): OpportunitySummaryView {
  return {
    ...record,
    coverImage: coverPublicId ? { url: storage.url(coverPublicId) } : null,
  };
}

/**
 * Text, filters, location and "cerca de mí" over visible opportunities. With
 * text, it also searches by meaning; if the model fails or takes too long,
 * by words alone.
 */
export class SearchOpportunities {
  constructor(
    private readonly search: OpportunitySearchPort,
    private readonly references: ReferenceResolver,
    private readonly storage: OpportunityImageStoragePort,
    private readonly clock: Clock,
    private readonly embeddings: EmbeddingPort,
  ) {}

  private async semanticQuery(text: string): Promise<SemanticQuery | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), QUERY_EMBEDDING_TIMEOUT_MS);
    });
    const embedding = this.embeddings
      .embed([queryText(text)])
      .then(([vector]) => vector ?? null)
      .catch(() => null);
    const vector = await Promise.race([embedding, timeout]);
    clearTimeout(timer);
    if (!vector) return null;
    return {
      vector,
      modelVersion: this.embeddings.modelVersion,
      candidates: SEMANTIC_CANDIDATES,
      minSimilarity: SEMANTIC_MIN_SIMILARITY,
    };
  }

  async execute(actor: Actor | null, query: SearchQuery): Promise<SearchResult> {
    const radiusKm = query.radiusKm ?? 10;
    if (!(SEARCH_RADII_KM as readonly number[]).includes(radiusKm)) {
      throw new ValidationError([
        { field: 'radiusKm', message: 'Must be 5, 10, 25 or 50' },
      ]);
    }
    if (!query.deadlineFrom !== !query.deadlineTo) {
      throw new ValidationError([
        { field: query.deadlineFrom ? 'deadlineTo' : 'deadlineFrom', message: 'Send both deadlineFrom and deadlineTo' },
      ]);
    }
    if (query.deadlineFrom && query.deadlineTo && query.deadlineFrom > query.deadlineTo) {
      throw new ValidationError([{ field: 'deadlineTo', message: 'Must be on or after deadlineFrom' }]);
    }
    const reference = await this.references.resolve(actor, query);
    const text = query.q?.trim() || null;
    const semantic = text ? await this.semanticQuery(text) : null;
    const criteria: SearchCriteria = {
      text,
      categories: query.category ?? [],
      types: query.type ?? [],
      fields: query.field ?? [],
      modalities: query.modality ?? [],
      timeSlots: query.timeSlot ?? [],
      from: query.from ?? null,
      to: query.to ?? null,
      deadline:
        query.deadlineFrom && query.deadlineTo
          ? { from: query.deadlineFrom, to: query.deadlineTo }
          : null,
      area: query.district
        ? { level: 'district', code: query.district }
        : query.province
          ? { level: 'province', code: query.province }
          : query.department
            ? { level: 'department', code: query.department }
            : null,
      includeRemote: query.includeRemote ?? false,
      near: reference
        ? { point: reference, radiusKm: radiusKm as SearchRadiusKm }
        : null,
      today: limaDate(this.clock.now()),
      page: query.page,
      pageSize: query.pageSize,
      ...(semantic ? { semantic } : {}),
    };
    const page = await this.search.search(criteria);
    return {
      ...page,
      items: page.items.map((item) => presentSummary(this.storage, item)),
      reference: reference && {
        lat: reference.lat,
        lng: reference.lng,
        source: reference.source,
        place: reference.place,
      },
    };
  }
}

/** Public detail; the distance only when a reference point is available. */
export class GetOpportunityDetail {
  constructor(
    private readonly search: OpportunitySearchPort,
    private readonly references: ReferenceResolver,
    private readonly storage: OpportunityImageStoragePort,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor | null,
    id: string,
    query: ReferenceQuery,
  ): Promise<OpportunityDetailView> {
    // A profile without a district only means "no distance" here.
    const reference = await this.references
      .resolve(actor, query)
      .catch((error: unknown) => {
        if (error instanceof ProfileLocationMissingError) return null;
        throw error;
      });
    const record = await this.search.findVisible(
      id,
      limaDate(this.clock.now()),
      reference,
    );
    if (!record) throw new NotFoundError('Opportunity');
    const { galleryPublicIds, ...summary } = record;
    return {
      ...presentSummary(this.storage, summary),
      description: record.description,
      requirements: record.requirements,
      address: record.address,
      gallery: galleryPublicIds.map((publicId) => ({
        url: this.storage.url(publicId),
      })),
    } as OpportunityDetailView;
  }
}
