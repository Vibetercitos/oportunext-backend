import { Clock } from '../../../../shared/application/clock.port.js';
import { ruleFields } from '../../domain/field-rules.js';
import { type FieldClassification, FieldClassifierPort } from '../ports/field-classifier.port.js';
import type { Page } from '../../../../shared/application/pagination.js';
import {
  type DistrictInfo,
  LocationPort,
} from '../../../location/application/ports/location.port.js';
import {
  Opportunity,
  type OpportunityProps,
  type OpportunityStatus,
} from '../../domain/opportunity.js';
import { EmbeddingPort } from '../ports/embedding.port.js';
import { type GeocodingQuery, GeocodingPort } from '../ports/geocoding.port.js';
import {
  OpportunityImageStoragePort,
  type SignedUpload,
  type UploadedImage,
} from '../ports/opportunity-image-storage.port.js';
import {
  type OpportunityListQuery,
  OpportunityQueryPort,
  type OpportunityRecord,
} from '../ports/opportunity.query.port.js';
import { OpportunityRepositoryPort } from '../ports/opportunity.repository.port.js';

export class FixedClock extends Clock {
  constructor(private current = new Date('2026-10-12T15:00:00Z')) {
    super();
  }

  now(): Date {
    return new Date(this.current);
  }

  set(iso: string): void {
    this.current = new Date(iso);
  }
}

export const WANCHAQ: DistrictInfo = {
  code: '080108',
  name: 'Wanchaq',
  province: { code: '0801', name: 'Cusco' },
  department: { code: '08', name: 'Cusco' },
  referencePoint: { lat: -13.521389, lng: -71.966667 },
};

export class FakeLocations extends LocationPort {
  readonly districts = new Map([[WANCHAQ.code, WANCHAQ]]);

  async findDistrict(code: string) {
    return this.districts.get(code) ?? null;
  }

  /** Like the real adapter: no accents, no case. */
  async findDistrictByNames(names: {
    department: string;
    province: string;
    district: string;
  }): Promise<DistrictInfo | null> {
    const plain = (value: string) =>
      value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();
    return (
      [...this.districts.values()].find(
        (d) =>
          plain(d.name) === plain(names.district) &&
          plain(d.province.name) === plain(names.province) &&
          plain(d.department.name) === plain(names.department),
      ) ?? null
    );
  }
}

export class InMemoryOpportunityRepository extends OpportunityRepositoryPort {
  readonly rows = new Map<string, OpportunityProps>();

  async findById(id: string) {
    const props = this.rows.get(id);
    return props ? Opportunity.restore(props) : null;
  }

  async insert(opportunity: Opportunity) {
    this.rows.set(opportunity.id, opportunity.toProps());
  }

  async update(opportunity: Opportunity) {
    this.rows.set(opportunity.id, opportunity.toProps());
  }
}

function statusOn(props: OpportunityProps, today: string): OpportunityStatus {
  if (props.status === 'published' && props.endDate && props.endDate < today) {
    return 'closed';
  }
  return props.status;
}

/** Reads the repository rows, like the JOINs of the TypeORM adapter. */
export class InMemoryOpportunityQueries extends OpportunityQueryPort {
  readonly organizationNames = new Map<string, string>();

  constructor(
    private readonly repository: InMemoryOpportunityRepository,
    private readonly locations: FakeLocations,
  ) {
    super();
  }

  private record(props: OpportunityProps): OpportunityRecord {
    const code = props.location?.districtCode;
    const district = code ? this.locations.districts.get(code) : undefined;
    return {
      opportunity: props,
      organization: {
        id: props.organizationId,
        name:
          this.organizationNames.get(props.organizationId) ?? 'Organización',
        isActive: true,
      },
      place: district
        ? {
            district: district.name,
            province: district.province.name,
            department: district.department.name,
          }
        : null,
    };
  }

  async findById(id: string) {
    const props = this.repository.rows.get(id);
    return props ? this.record(props) : null;
  }

  async listByOrganization(
    organizationId: string,
    query: OpportunityListQuery,
  ) {
    return this.page((props) => props.organizationId === organizationId, query);
  }

  async listAll(query: OpportunityListQuery) {
    return this.page(() => true, query);
  }

  private page(
    belongs: (props: OpportunityProps) => boolean,
    { status, today, page, pageSize }: OpportunityListQuery,
  ): Page<OpportunityRecord> {
    const matching = [...this.repository.rows.values()]
      .filter(belongs)
      .filter((props) => !status || statusOn(props, today) === status)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (page - 1) * pageSize;
    return {
      items: matching.slice(start, start + pageSize).map((p) => this.record(p)),
      total: matching.length,
      page,
      pageSize,
    };
  }
}

export class FakeGeocoder extends GeocodingPort {
  readonly queries: GeocodingQuery[] = [];
  result: { lat: number; lng: number } | null = null;

  async geocode(query: GeocodingQuery) {
    this.queries.push(query);
    return this.result;
  }
}

export class FakeImageStorage extends OpportunityImageStoragePort {
  /** Files "uploaded by the browser", by opportunity. */
  readonly uploads = new Map<
    string,
    UploadedImage & { opportunityId: string }
  >();
  readonly deleted: string[] = [];

  upload(
    opportunityId: string,
    publicId: string,
    format = 'jpg',
    bytes = 1024,
  ) {
    this.uploads.set(publicId, { opportunityId, publicId, format, bytes });
  }

  async signUpload(params: { opportunityId: string }): Promise<SignedUpload> {
    return {
      uploadUrl: 'https://upload.test/image',
      fields: { folder: `opportunities/${params.opportunityId}` },
    };
  }

  async findUpload(params: { opportunityId: string; publicId: string }) {
    const upload = this.uploads.get(params.publicId);
    if (!upload || upload.opportunityId !== params.opportunityId) return null;
    return {
      publicId: upload.publicId,
      format: upload.format,
      bytes: upload.bytes,
    };
  }

  url(publicId: string): string {
    return `https://images.test/${publicId}`;
  }

  async delete(publicId: string) {
    this.uploads.delete(publicId);
    this.deleted.push(publicId);
  }
}

/** Records the texts it gets; answers with `respond`, by default [1, 0, 0] each. */
export class FakeEmbedder extends EmbeddingPort {
  readonly modelVersion = 'fake-v1';
  texts: string[][] = [];

  constructor(
    private readonly respond: (texts: string[]) => Promise<number[][]> = (
      texts,
    ) => Promise.resolve(texts.map(() => [1, 0, 0])),
  ) {
    super();
  }

  embed(texts: string[]): Promise<number[][]> {
    this.texts.push(texts);
    return this.respond(texts);
  }
}

/**
 * Deterministic classifier for the tests: the keyword rules, with a fixed
 * confidence. `modelVersion` can change to simulate a new model.
 */
export class FakeFieldClassifier extends FieldClassifierPort {
  calls: string[] = [];

  constructor(
    public modelVersion = 'fields-test',
    readonly reviewThreshold = 0.5,
    private readonly confidence = 0.9,
  ) {
    super();
  }

  classify(title: string, institution: string | null): Promise<FieldClassification> {
    this.calls.push(title);
    return Promise.resolve({
      fields: ruleFields(title, institution),
      confidence: this.confidence,
      modelVersion: this.modelVersion,
    });
  }
}
