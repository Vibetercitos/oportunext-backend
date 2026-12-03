import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Clock } from '../../../../../shared/application/clock.port.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { OrganizationOpportunityMilestone } from '../../../application/ports/organization-opportunity-milestone.port.js';
import { limaDate } from '../../../domain/opportunity.js';
import { OpportunityOrmEntity } from './opportunity.orm.entity.js';

@Injectable()
export class TypeOrmOrganizationOpportunityMilestone extends OrganizationOpportunityMilestone {
  constructor(private readonly dataSource: DataSource, private readonly clock: Clock) {
    super();
  }

  exists(organizationId: string): Promise<boolean> {
    return currentEntityManager(this.dataSource).getRepository(OpportunityOrmEntity)
      .createQueryBuilder('opportunity')
      .where('opportunity.organization_id = :organizationId', { organizationId })
      .andWhere(`(opportunity.status = 'draft' OR (opportunity.status = 'published'
        AND (opportunity.end_date IS NULL OR opportunity.end_date >= :today)))`, {
        today: limaDate(this.clock.now()),
      })
      .getExists();
  }
}
