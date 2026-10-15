import { Injectable } from '@nestjs/common';
import { Brackets, DataSource, In, type SelectQueryBuilder } from 'typeorm';
import type { Page } from '../../../../../shared/application/pagination.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type OpportunityListQuery,
  OpportunityQueryPort,
  type OpportunityRecord,
} from '../../../application/ports/opportunity.query.port.js';
import { opportunityToProps } from './opportunity.mappers.js';
import {
  OpportunityImageOrmEntity,
  OpportunityOrmEntity,
} from './opportunity.orm.entity.js';

/**
 * Read side with JOINs to `organizations` and the territorial division
 * (ADR-005: read-only, never writes those tables).
 */
@Injectable()
export class TypeOrmOpportunityQuery extends OpportunityQueryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  private baseQuery(): SelectQueryBuilder<OpportunityOrmEntity> {
    return this.manager
      .getRepository(OpportunityOrmEntity)
      .createQueryBuilder('opportunity')
      .innerJoinAndSelect('opportunity.organization', 'organization')
      .leftJoinAndSelect('opportunity.district', 'district')
      .leftJoinAndSelect('district.province', 'province')
      .leftJoinAndSelect('province.department', 'department');
  }

  async findById(id: string): Promise<OpportunityRecord | null> {
    const row = await this.baseQuery()
      .where('opportunity.id = :id', { id })
      .getOne();
    if (!row) return null;
    const [record] = await this.withImages([row]);
    return record;
  }

  listByOrganization(
    organizationId: string,
    query: OpportunityListQuery,
  ): Promise<Page<OpportunityRecord>> {
    return this.page(
      this.baseQuery().where('opportunity.organization_id = :organizationId', {
        organizationId,
      }),
      query,
    );
  }

  listAll(query: OpportunityListQuery): Promise<Page<OpportunityRecord>> {
    return this.page(this.baseQuery(), query);
  }

  private async page(
    builder: SelectQueryBuilder<OpportunityOrmEntity>,
    { status, today, page, pageSize }: OpportunityListQuery,
  ): Promise<Page<OpportunityRecord>> {
    if (status === 'draft' || status === 'removed') {
      builder.andWhere('opportunity.status = :status', { status });
    }
    if (status === 'published') {
      builder.andWhere(
        new Brackets((where) =>
          where
            .where(`opportunity.status = 'published'`)
            .andWhere(
              '(opportunity.end_date IS NULL OR opportunity.end_date >= :today)',
              { today },
            ),
        ),
      );
    }
    if (status === 'closed') {
      builder
        .andWhere(`opportunity.status = 'published'`)
        .andWhere('opportunity.end_date < :today', { today });
    }
    const [rows, total] = await builder
      .orderBy('opportunity.created_at', 'DESC')
      .addOrderBy('opportunity.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return {
      items: await this.withImages(rows),
      total,
      page,
      pageSize,
    };
  }

  private async withImages(
    rows: OpportunityOrmEntity[],
  ): Promise<OpportunityRecord[]> {
    const images = rows.length
      ? await this.manager
          .getRepository(OpportunityImageOrmEntity)
          .findBy({ opportunityId: In(rows.map((row) => row.id)) })
      : [];
    return rows.map((row) => {
      const district = row.district;
      return {
        opportunity: opportunityToProps(
          row,
          images.filter((image) => image.opportunityId === row.id),
        ),
        organization: {
          id: row.organization!.id,
          name: row.organization!.name,
          isActive: row.organization!.isActive,
        },
        place: district
          ? {
              district: district.name,
              province: district.province!.name,
              department: district.province!.department!.name,
            }
          : null,
      };
    });
  }
}
