import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Application } from '../../../domain/application.js';
import type {
  ApplicationRepositoryPort,
  PaginatedResult,
} from '../../../application/ports/application.repository.port.js';
import { ApplicationOrmEntity } from './application.orm.entity.js';
import { applicationToDomain, applicationToOrm } from './application.mappers.js';

@Injectable()
export class TypeOrmApplicationRepository implements ApplicationRepositoryPort {
  constructor(
    @InjectRepository(ApplicationOrmEntity)
    private readonly repo: Repository<ApplicationOrmEntity>,
  ) {}

  async save(application: Application): Promise<void> {
    const orm = applicationToOrm(application);
    await this.repo.save(orm);
  }

  async findById(id: string): Promise<Application | null> {
    const found = await this.repo.findOneBy({ id });
    return found ? applicationToDomain(found) : null;
  }

  async findByOpportunityAndVolunteer(
    opportunityId: string,
    volunteerId: string,
  ): Promise<Application | null> {
    const found = await this.repo.findOneBy({ opportunityId, volunteerId });
    return found ? applicationToDomain(found) : null;
  }

  async findByVolunteerId(
    volunteerId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<Application>> {
    const [items, total] = await this.repo.findAndCount({
      where: { volunteerId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      items: items.map(applicationToDomain),
      total,
      page,
      pageSize,
    };
  }

  async findByOpportunityId(
    opportunityId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<Application>> {
    const [items, total] = await this.repo.findAndCount({
      where: { opportunityId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      items: items.map(applicationToDomain),
      total,
      page,
      pageSize,
    };
  }
}
