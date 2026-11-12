import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { ReportRepositoryPort } from '../../../application/ports/report.repository.port.js';
import { Report, ReportAlreadyExistsError } from '../../../domain/report.js';
import { ReportOrmEntity } from './report.orm.entity.js';

@Injectable()
export class TypeOrmReportRepository extends ReportRepositoryPort {
  constructor(private readonly dataSource: DataSource) { super(); }
  private get repo() { return currentEntityManager(this.dataSource).getRepository(ReportOrmEntity); }

  async findById(id: string) { const row = await this.repo.findOneBy({ id }); return row ? Report.restore(row) : null; }
  async findByOpportunityAndVolunteer(opportunityId: string, volunteerId: string) {
    const row = await this.repo.findOneBy({ opportunityId, volunteerId });
    return row ? Report.restore(row) : null;
  }
  async listPending() {
    const rows = await this.repo.find({ where: { status: 'pending' }, order: { createdAt: 'ASC' } });
    return rows.map((row) => Report.restore(row));
  }
  async insert(report: Report) {
    try { await this.repo.insert(report.toProps()); }
    catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ReportAlreadyExistsError();
      throw error;
    }
  }
  async update(report: Report) { await this.repo.update({ id: report.id }, report.toProps()); }
  async resolveOtherPendingForOpportunity(opportunityId: string, exceptId: string, adminId: string, reason: string, now: Date) {
    await this.repo.createQueryBuilder().update(ReportOrmEntity)
      .set({ status: 'upheld', resolvedBy: adminId, resolutionReason: reason, resolvedAt: now })
      .where('convocatoria_id = :opportunityId AND status = :status AND id <> :exceptId', { opportunityId, status: 'pending', exceptId })
      .execute();
  }
}
