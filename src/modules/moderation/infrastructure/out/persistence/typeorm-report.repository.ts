import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { ReportRepositoryPort, type ReportOpportunityContext } from '../../../application/ports/report.repository.port.js';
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
  async opportunityContexts(ids: string[]): Promise<ReportOpportunityContext[]> {
    if (!ids.length) return [];
    return currentEntityManager(this.dataSource).query(`
      SELECT o.id, o.title,
        CASE WHEN o.status = 'published' AND o.end_date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date THEN 'closed' ELSE o.status::text END AS status,
        COALESCE(org.name, o.institution_name) AS "organizationName", COALESCE(org.department, ldpt.name) AS department,
        COALESCE(org.district, ld.name) AS district, o.published_at AS "publishedAt"
      FROM opportunities o LEFT JOIN organizations org ON org.id = o.organization_id
      LEFT JOIN location_districts ld ON ld.code = o.district_code
      LEFT JOIN location_provinces lp ON lp.code = ld.province_code
      LEFT JOIN location_departments ldpt ON ldpt.code = lp.department_code
      WHERE o.id = ANY($1::uuid[])`, [ids]) as Promise<ReportOpportunityContext[]>;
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
