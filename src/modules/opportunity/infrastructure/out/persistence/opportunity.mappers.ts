import {
  Opportunity,
  type OpportunityProps,
} from '../../../domain/opportunity.js';
import {
  OpportunityImageOrmEntity,
  OpportunityOrmEntity,
} from './opportunity.orm.entity.js';

/** Domain <-> persistence mappers: tables and domain change independently. */

export function opportunityToProps(
  row: OpportunityOrmEntity,
  images: OpportunityImageOrmEntity[],
): OpportunityProps {
  // The manager's aggregate only covers native opportunities; external ones
  // are written by the ingestion port and never loaded here.
  if (row.organizationId === null || row.createdBy === null) {
    throw new Error(`Opportunity ${row.id} is external and has no manager aggregate`);
  }
  const hasLocation =
    row.districtCode !== null || row.address !== null || row.latitude !== null;
  return {
    id: row.id,
    organizationId: row.organizationId,
    createdBy: row.createdBy,
    status: row.status,
    title: row.title,
    description: row.description,
    requirements: row.requirements,
    category: row.category,
    skills: row.skills,
    modality: row.modality,
    schedule: row.schedule,
    timeSlots: row.timeSlots,
    startDate: row.startDate,
    endDate: row.endDate,
    slots: row.slots,
    location: hasLocation
      ? {
          districtCode: row.districtCode,
          address: row.address,
          lat: row.latitude,
          lng: row.longitude,
        }
      : null,
    images: images
      .map((image) => ({
        id: image.id,
        kind: image.kind,
        publicId: image.publicId,
        position: image.position,
        createdAt: image.createdAt,
      }))
      .sort((a, b) =>
        a.kind === b.kind
          ? a.position - b.position
          : a.kind === 'cover'
            ? -1
            : 1,
      ),
    removal:
      row.removalReason !== null && row.removalOrigin !== null
        ? {
            reason: row.removalReason,
            origin: row.removalOrigin,
            removedBy: row.removedBy!,
            removedAt: row.removedAt!,
          }
        : null,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function opportunityToDomain(
  row: OpportunityOrmEntity,
  images: OpportunityImageOrmEntity[],
): Opportunity {
  return Opportunity.restore(opportunityToProps(row, images));
}

export function opportunityToOrm(opportunity: Opportunity): {
  row: OpportunityOrmEntity;
  images: OpportunityImageOrmEntity[];
} {
  const { location, removal, images, ...props } = opportunity.toProps();
  const row = Object.assign(new OpportunityOrmEntity(), {
    ...props,
    districtCode: location?.districtCode ?? null,
    address: location?.address ?? null,
    latitude: location?.lat ?? null,
    longitude: location?.lng ?? null,
    removalReason: removal?.reason ?? null,
    removalOrigin: removal?.origin ?? null,
    removedBy: removal?.removedBy ?? null,
    removedAt: removal?.removedAt ?? null,
  });
  return {
    row,
    images: images.map((image) =>
      Object.assign(new OpportunityImageOrmEntity(), {
        ...image,
        opportunityId: props.id,
      }),
    ),
  };
}
