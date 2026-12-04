import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  currentEntityManager,
  TypeOrmTransactionManager,
} from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { OpportunityRepositoryPort } from '../../../application/ports/opportunity.repository.port.js';
import type { Opportunity } from '../../../domain/opportunity.js';
import {
  opportunityToDomain,
  opportunityToOrm,
} from './opportunity.mappers.js';
import {
  OpportunityImageOrmEntity,
  OpportunityOrmEntity,
} from './opportunity.orm.entity.js';

@Injectable()
export class TypeOrmOpportunityRepository extends OpportunityRepositoryPort {
  private readonly transactions: TypeOrmTransactionManager;

  constructor(private readonly dataSource: DataSource) {
    super();
    this.transactions = new TypeOrmTransactionManager(dataSource);
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  /** Only `native` rows are aggregates; external ones belong to the ingestion catalog (ADR-023). */
  async findById(id: string): Promise<Opportunity | null> {
    const row = await this.manager
      .getRepository(OpportunityOrmEntity)
      .findOneBy({ id, origin: 'native' });
    if (!row) return null;
    const images = await this.manager
      .getRepository(OpportunityImageOrmEntity)
      .findBy({ opportunityId: id });
    return opportunityToDomain(row, images);
  }

  async insert(opportunity: Opportunity): Promise<void> {
    const { row, images } = opportunityToOrm(opportunity);
    await this.transactions.run(async () => {
      await this.manager.getRepository(OpportunityOrmEntity).insert(row);
      if (images.length > 0) {
        await this.manager
          .getRepository(OpportunityImageOrmEntity)
          .insert(images);
      }
    });
  }

  /** The images are replaced as a whole; their ids come from the domain. */
  async update(opportunity: Opportunity): Promise<void> {
    const { row, images } = opportunityToOrm(opportunity);
    const { id, ...changes } = row;
    await this.transactions.run(async () => {
      await this.manager
        .getRepository(OpportunityOrmEntity)
        .update({ id }, changes);
      const imageRepository = this.manager.getRepository(
        OpportunityImageOrmEntity,
      );
      await imageRepository.delete({ opportunityId: id });
      if (images.length > 0) await imageRepository.insert(images);
    });
  }
}
