import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In, QueryFailedError } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { ApplicationDuplicateError } from '../../../domain/errors.js';
import type { Application } from '../../../domain/application.js';
import { ApplicationRepositoryPort, type ApplicationListFilter, type ApplicationStatusCounts, type PaginatedResult } from '../../../application/ports/application.repository.port.js';
import type { ApplicationCounts } from '../../../application/ports/application-count.port.js';
import { ApplicationOrmEntity } from './application.orm.entity.js';
import { applicationToDomain, applicationToOrm } from './application.mappers.js';

@Injectable()
export class TypeOrmApplicationRepository extends ApplicationRepositoryPort {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {
    super();
  }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(ApplicationOrmEntity);
  }

  async save(application: Application): Promise<void> {
    try {
      await this.repository.save(applicationToOrm(application));
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const driver = error.driverError as { code?: string; constraint?: string };
        if (driver.code === '23505' && driver.constraint === 'UQ_applications_opportunity_volunteer') {
          throw new ApplicationDuplicateError();
        }
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Application | null> {
    const row = await this.repository.findOneBy({ id });
    return row ? applicationToDomain(row) : null;
  }

  async findByOpportunityAndVolunteer(opportunityId: string, volunteerId: string): Promise<Application | null> {
    const row = await this.repository.findOneBy({ opportunityId, volunteerId });
    return row ? applicationToDomain(row) : null;
  }

  async findByVolunteerId(volunteerId: string, page: number, pageSize: number, filter: ApplicationListFilter = 'all'): Promise<PaginatedResult<Application>> {
    const statuses = filter === 'active' ? ['submitted', 'in_review'] as const : ['accepted', 'rejected', 'withdrawn'] as const;
    const [rows, total] = await this.repository.findAndCount({
      where: filter === 'all' ? { volunteerId } : { volunteerId, status: In([...statuses]) },
      order: { createdAt: 'DESC' }, skip: (page - 1) * pageSize, take: pageSize,
    });
    return { items: rows.map(applicationToDomain), total, page, pageSize };
  }

  async getStatusCountsByVolunteer(volunteerId: string): Promise<ApplicationStatusCounts> {
    const row = await this.repository.createQueryBuilder('application')
      .select('COUNT(*)', 'all')
      .addSelect("COUNT(*) FILTER (WHERE application.status IN ('submitted', 'in_review'))", 'active')
      .addSelect("COUNT(*) FILTER (WHERE application.status IN ('accepted', 'rejected', 'withdrawn'))", 'resolved')
      .addSelect("COUNT(*) FILTER (WHERE application.status = 'accepted')", 'accepted')
      .where('application.volunteerId = :volunteerId', { volunteerId })
      .getRawOne<{ all: string; active: string; resolved: string; accepted: string }>();
    return { all: Number(row?.all ?? 0), active: Number(row?.active ?? 0), resolved: Number(row?.resolved ?? 0), accepted: Number(row?.accepted ?? 0) };
  }

  async findByOpportunityId(opportunityId: string, page: number, pageSize: number): Promise<PaginatedResult<Application>> {
    const [rows, total] = await this.repository.findAndCount({
      where: { opportunityId }, order: { createdAt: 'DESC' }, skip: (page - 1) * pageSize, take: pageSize,
    });
    return { items: rows.map(applicationToDomain), total, page, pageSize };
  }

  async getCounts(opportunityIds: string[]): Promise<ApplicationCounts[]> {
    if (opportunityIds.length === 0) return [];
    const rows = await this.repository.createQueryBuilder('application')
      .select('application.opportunityId', 'opportunityId')
      .addSelect("COUNT(*) FILTER (WHERE application.status <> 'withdrawn')", 'total')
      .addSelect("COUNT(*) FILTER (WHERE application.status = 'submitted')", 'pendingReview')
      .where('application.opportunityId IN (:...opportunityIds)', { opportunityIds })
      .groupBy('application.opportunityId')
      .getRawMany<{ opportunityId: string; total: string; pendingReview: string }>();
    const byId = new Map(rows.map((row) => [row.opportunityId, row]));
    return opportunityIds.map((opportunityId) => {
      const row = byId.get(opportunityId);
      return { opportunityId, total: Number(row?.total ?? 0), pendingReview: Number(row?.pendingReview ?? 0) };
    });
  }
}
