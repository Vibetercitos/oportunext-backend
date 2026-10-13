import type { Page } from '../../../shared/application/pagination.js';
import { NotFoundError } from '../../../shared/domain/application-error.js';
import {
  Opportunity,
  type OpportunityCategory,
  type OpportunityModality,
  type OpportunityStatus,
  type RemovalOrigin,
  type TimeSlot,
} from '../domain/opportunity.js';
import type { OpportunityImageStoragePort } from './ports/opportunity-image-storage.port.js';
import type {
  OpportunityQueryPort,
  OpportunityRecord,
} from './ports/opportunity.query.port.js';

export interface ImageView {
  id: string;
  url: string;
}

/** `Opportunity` of the API contract. */
export interface OpportunityView {
  id: string;
  status: OpportunityStatus;
  title: string;
  description: string | null;
  requirements: string | null;
  category: OpportunityCategory | null;
  skills: string[];
  modality: OpportunityModality | null;
  schedule: string | null;
  timeSlots: TimeSlot[];
  startDate: string | null;
  endDate: string | null;
  slots: number | null;
  location: {
    districtCode: string | null;
    district: string | null;
    province: string | null;
    department: string | null;
    address: string | null;
    lat: number | null;
    lng: number | null;
  } | null;
  coverImage: ImageView | null;
  gallery: ImageView[];
  organization: { id: string; name: string };
  removal: { reason: string; origin: RemovalOrigin; removedAt: Date } | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Builds the response from the read side, with the status derived at `now`. */
export class OpportunityPresenter {
  constructor(
    private readonly queries: OpportunityQueryPort,
    private readonly storage: OpportunityImageStoragePort,
  ) {}

  async find(id: string, now: Date): Promise<OpportunityView> {
    const record = await this.queries.findById(id);
    if (!record) throw new NotFoundError('Opportunity');
    return this.present(record, now);
  }

  presentPage(page: Page<OpportunityRecord>, now: Date): Page<OpportunityView> {
    return {
      ...page,
      items: page.items.map((record) => this.present(record, now)),
    };
  }

  present(record: OpportunityRecord, now: Date): OpportunityView {
    const props = record.opportunity;
    const image = ({ id, publicId }: { id: string; publicId: string }) => ({
      id,
      url: this.storage.url(publicId),
    });
    const cover = props.images.find((candidate) => candidate.kind === 'cover');
    return {
      id: props.id,
      status: Opportunity.restore(props).statusAt(now),
      title: props.title,
      description: props.description,
      requirements: props.requirements,
      category: props.category,
      skills: props.skills,
      modality: props.modality,
      schedule: props.schedule,
      timeSlots: props.timeSlots,
      startDate: props.startDate,
      endDate: props.endDate,
      slots: props.slots,
      location: props.location
        ? {
            districtCode: props.location.districtCode,
            district: record.place?.district ?? null,
            province: record.place?.province ?? null,
            department: record.place?.department ?? null,
            address: props.location.address,
            lat: props.location.lat,
            lng: props.location.lng,
          }
        : null,
      coverImage: cover ? image(cover) : null,
      gallery: props.images
        .filter((candidate) => candidate.kind === 'gallery')
        .sort((a, b) => a.position - b.position)
        .map(image),
      organization: record.organization,
      removal: props.removal
        ? {
            reason: props.removal.reason,
            origin: props.removal.origin,
            removedAt: props.removal.removedAt,
          }
        : null,
      publishedAt: props.publishedAt,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    };
  }
}
