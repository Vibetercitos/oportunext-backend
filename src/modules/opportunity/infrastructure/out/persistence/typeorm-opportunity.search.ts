import type { Funding, OpportunityOrigin, OpportunityType, StudyLevel } from '../../../domain/opportunity-kind.js';
import { Injectable } from '@nestjs/common';
import { Brackets, DataSource, type SelectQueryBuilder } from 'typeorm';
import type { Page } from '../../../../../shared/application/pagination.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type GeoPoint,
  type OpportunityDetailRecord,
  OpportunitySearchPort,
  type OpportunitySummaryRecord,
  type SearchCriteria,
} from '../../../application/ports/opportunity-search.port.js';
import type {
  OpportunityCategory,
  OpportunityModality,
  TimeSlot,
} from '../../../domain/opportunity.js';
import {
  OpportunityImageOrmEntity,
  OpportunityOrmEntity,
} from './opportunity.orm.entity.js';

/** Same expression as the GiST index of AddOpportunitySearch. */
const POINT = 'll_to_earth(o.latitude::float8, o.longitude::float8)';
const FROM = 'll_to_earth(CAST(:refLat AS float8), CAST(:refLng AS float8))';
const DISTANCE_M = `earth_distance(${POINT}, ${FROM})`;
const NORMALIZE = (sql: string) =>
  `translate(lower(${sql}), 'áéíóúüñ', 'aeiouun')`;

interface Row {
  id: string;
  title: string;
  category: OpportunityCategory | null;
  modality: OpportunityModality | null;
  time_slots: string | string[];
  schedule: string | null;
  start_date: string | null;
  end_date: string | null;
  slots: number | null;
  skills: string[];
  latitude: string | null;
  longitude: string | null;
  published_at: Date;
  organization_id: string | null;
  organization_name: string | null;
  origin: OpportunityOrigin;
  type: OpportunityType;
  institution_name: string | null;
  official_url: string | null;
  funding: Funding | null;
  destination_country: string | null;
  study_levels: StudyLevel[];
  eligibility: string | null;
  deadline_estimated: boolean;
  district_name: string | null;
  province_name: string | null;
  department_name: string | null;
  cover_public_id: string | null;
  distance_m: number | string | null;
}

/** node-postgres does not parse arrays of custom enum types: `{a,b}`. */
function parseTimeSlots(value: string | string[]): TimeSlot[] {
  if (Array.isArray(value)) return value as TimeSlot[];
  const inner = value.replace(/^\{|\}$/g, '');
  return (inner ? inner.split(',') : []) as TimeSlot[];
}

function toSummary(row: Row): OpportunitySummaryRecord {
  const lat = row.latitude === null ? null : Number(row.latitude);
  const lng = row.longitude === null ? null : Number(row.longitude);
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    modality: row.modality,
    timeSlots: parseTimeSlots(row.time_slots),
    schedule: row.schedule,
    startDate: row.start_date,
    endDate: row.end_date,
    slots: row.slots,
    skills: row.skills,
    organization:
      row.organization_id && row.organization_name
        ? { id: row.organization_id, name: row.organization_name }
        : null,
    origin: row.origin,
    type: row.type,
    institutionName: row.institution_name,
    officialUrl: row.official_url,
    funding: row.funding,
    destinationCountry: row.destination_country,
    studyLevels: row.study_levels,
    eligibility: row.eligibility,
    deadlineEstimated: row.deadline_estimated,
    place: row.district_name
      ? {
          district: row.district_name,
          province: row.province_name!,
          department: row.department_name!,
        }
      : null,
    point: lat !== null && lng !== null ? { lat, lng } : null,
    coverPublicId: row.cover_public_id,
    distanceKm:
      row.distance_m === null || row.distance_m === undefined
        ? null
        : Math.round(Number(row.distance_m) / 100) / 10,
    publishedAt: row.published_at,
  };
}

/**
 * Read side for volunteers over `opportunities`, with read-only JOINs to
 * `organizations` (active, name) and the territorial division (names).
 */
@Injectable()
export class TypeOrmOpportunitySearch extends OpportunitySearchPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  /** Visible opportunities, with the summary columns selected as raw values. */
  private visible(
    today: string,
    from: GeoPoint | null,
  ): SelectQueryBuilder<OpportunityOrmEntity> {
    const builder = this.manager
      .getRepository(OpportunityOrmEntity)
      .createQueryBuilder('o')
      .leftJoin('o.organization', 'org')
      .leftJoin('o.district', 'd')
      .leftJoin('d.province', 'p')
      .leftJoin('p.department', 'dep')
      .select([
        'o.id AS id',
        'o.title AS title',
        'o.category AS category',
        'o.modality AS modality',
        'o.time_slots AS time_slots',
        'o.schedule AS schedule',
        `to_char(o.start_date, 'YYYY-MM-DD') AS start_date`,
        `to_char(o.end_date, 'YYYY-MM-DD') AS end_date`,
        'o.slots AS slots',
        'o.skills AS skills',
        'o.latitude AS latitude',
        'o.longitude AS longitude',
        'o.published_at AS published_at',
        'org.id AS organization_id',
        'org.name AS organization_name',
        'o.origin AS origin',
        'o.type AS type',
        'o.institution_name AS institution_name',
        'o.official_url AS official_url',
        'o.funding AS funding',
        'o.destination_country AS destination_country',
        'o.study_levels AS study_levels',
        'o.eligibility AS eligibility',
        'o.deadline_estimated AS deadline_estimated',
        'd.name AS district_name',
        'p.name AS province_name',
        'dep.name AS department_name',
      ])
      .addSelect(
        (sub) =>
          sub
            .select('i.public_id')
            .from(OpportunityImageOrmEntity, 'i')
            .where('i.opportunity_id = o.id')
            .andWhere(`i.kind = 'cover'`)
            .limit(1),
        'cover_public_id',
      )
      .where(`o.status = 'published'`)
      // External ones without a deadline stay until their source drops them.
      .andWhere(
        `(o.end_date >= :today OR (o.origin = 'external' AND o.end_date IS NULL))`,
        { today },
      )
      .andWhere(`(o.origin = 'external' OR org.is_active = true)`);
    if (from) {
      builder
        .addSelect(
          `CASE WHEN o.latitude IS NULL THEN NULL ELSE ${DISTANCE_M} END`,
          'distance_m',
        )
        .setParameters({ refLat: from.lat, refLng: from.lng });
    } else {
      builder.addSelect('NULL', 'distance_m');
    }
    return builder;
  }

  async search(
    criteria: SearchCriteria,
  ): Promise<Page<OpportunitySummaryRecord>> {
    const builder = this.visible(criteria.today, criteria.near?.point ?? null);

    if (criteria.types?.length) {
      builder.andWhere('o.type IN (:...types)', { types: criteria.types });
    }
    if (criteria.origin) {
      builder.andWhere('o.origin = :origin', { origin: criteria.origin });
    }
    if (criteria.text) {
      builder.andWhere(
        `o.search_vector @@ websearch_to_tsquery('spanish', ${NORMALIZE(':text')})`,
        { text: criteria.text },
      );
    }
    if (criteria.categories.length) {
      builder.andWhere('o.category IN (:...categories)', {
        categories: criteria.categories,
      });
    }
    if (criteria.modalities.length) {
      builder.andWhere('o.modality IN (:...modalities)', {
        modalities: criteria.modalities,
      });
    }
    if (criteria.timeSlots.length) {
      builder.andWhere(
        'o.time_slots && ARRAY[:...timeSlots]::opportunity_time_slot[]',
        {
          timeSlots: criteria.timeSlots,
        },
      );
    }
    if (criteria.from)
      builder.andWhere('o.end_date >= :from', { from: criteria.from });
    if (criteria.to)
      builder.andWhere('o.start_date <= :to', { to: criteria.to });
    if (criteria.deadline) {
      builder.andWhere('o.end_date BETWEEN :deadlineFrom AND :deadlineTo', {
        deadlineFrom: criteria.deadline.from,
        deadlineTo: criteria.deadline.to,
      });
    }
    if (criteria.area) {
      const { level, code } = criteria.area;
      const length = { department: 2, province: 4, district: 6 }[level];
      builder.andWhere(
        new Brackets((where) => {
          where.where(`left(o.district_code, ${length}) = :areaCode`, {
            areaCode: code,
          });
          if (criteria.includeRemote) where.orWhere(`o.modality = 'remote'`);
        }),
      );
    }
    if (criteria.near) {
      const radiusM = criteria.near.radiusKm * 1000;
      builder
        .andWhere(`o.modality IN ('in_person', 'hybrid')`)
        .andWhere('o.latitude IS NOT NULL AND o.longitude IS NOT NULL')
        // The box contains the circle and uses the GiST index; the distance trims it.
        .andWhere(`earth_box(${FROM}, :radiusM) @> ${POINT}`)
        .andWhere(`${DISTANCE_M} <= :radiusM`, { radiusM })
        .orderBy('distance_m', 'ASC');
    } else if (criteria.deadline) {
      // Calendar: the deadline that comes first, first.
      builder.orderBy('o.end_date', 'ASC');
    } else {
      // Opportunities published in oXtunity first, then the external catalog.
      builder
        .orderBy(`CASE WHEN o.origin = 'native' THEN 0 ELSE 1 END`, 'ASC')
        .addOrderBy('o.published_at', 'DESC');
    }
    builder.addOrderBy('o.id', 'ASC');

    const total = await builder.clone().orderBy().getCount();
    const rows = await builder
      .offset((criteria.page - 1) * criteria.pageSize)
      .limit(criteria.pageSize)
      .getRawMany<Row>();
    return {
      items: rows.map(toSummary),
      total,
      page: criteria.page,
      pageSize: criteria.pageSize,
    };
  }

  async findVisible(
    id: string,
    today: string,
    from: GeoPoint | null,
  ): Promise<OpportunityDetailRecord | null> {
    const row = await this.visible(today, from)
      .addSelect([
        'o.description AS description',
        'o.requirements AS requirements',
        'o.address AS address',
      ])
      .andWhere('o.id = :id', { id })
      .getRawOne<
        Row & {
          description: string | null;
          requirements: string | null;
          address: string | null;
        }
      >();
    if (!row) return null;
    const gallery = await this.manager
      .getRepository(OpportunityImageOrmEntity)
      .find({
        where: { opportunityId: id, kind: 'gallery' },
        order: { position: 'ASC' },
      });
    return {
      ...toSummary(row),
      description: row.description,
      requirements: row.requirements,
      address: row.address,
      galleryPublicIds: gallery.map((image) => image.publicId),
    };
  }

  async visibleOfOrganization(
    organizationId: string,
    today: string,
  ): Promise<OpportunitySummaryRecord[]> {
    const rows = await this.visible(today, null)
      .andWhere('o.organization_id = :organizationId', { organizationId })
      .orderBy('o.published_at', 'DESC')
      .limit(100)
      .getRawMany<Row>();
    return rows.map(toSummary);
  }
}
