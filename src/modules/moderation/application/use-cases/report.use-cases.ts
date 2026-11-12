import type { Clock } from '../../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { AuditLogPort } from '../../../audit/application/ports/audit-log.port.js';
import type { OpportunityPort } from '../../../opportunity/application/ports/opportunity.port.js';
import { Report, ReportAlreadyExistsError, type ReportReason } from '../../domain/report.js';
import type { OpportunityRemovalPort } from '../ports/opportunity-removal.port.js';
import type { ReportRepositoryPort } from '../ports/report.repository.port.js';

export class CreateReport {
  constructor(private readonly reports: ReportRepositoryPort, private readonly opportunities: OpportunityPort, private readonly clock: Clock) {}

  async execute(input: { opportunityId: string; volunteerId: string; reason: ReportReason; comment?: string | null }) {
    const opportunity = await this.opportunities.findForApplication(input.opportunityId);
    if (!opportunity || opportunity.status !== 'published') throw new NotFoundError('Opportunity');
    if (await this.reports.findByOpportunityAndVolunteer(input.opportunityId, input.volunteerId)) throw new ReportAlreadyExistsError();
    const report = Report.create(input, this.clock.now());
    await this.reports.insert(report);
    return { id: report.id, status: report.status };
  }
}

export class ListPendingReports {
  constructor(private readonly reports: ReportRepositoryPort, private readonly opportunities: OpportunityPort) {}

  async execute() {
    const pending = await this.reports.listPending();
    const context = new Map((await this.reports.opportunityContexts([...new Set(pending.map((report) => report.opportunityId))])).map((item) => [item.id, item]));
    const groups = new Map<string, { opportunityId: string; title: string | null; status: string | null; organizationName: string | null; department: string | null; district: string | null; publishedAt: Date | null; count: number; reports: { id: string; reason: string; comment: string | null; createdAt: Date }[] }>();
    for (const report of pending) {
      const item = report.toProps();
      let group = groups.get(item.opportunityId);
      if (!group) {
        const opportunity = context.get(item.opportunityId);
        const fallback = opportunity ? null : await this.opportunities.findForApplication(item.opportunityId);
        group = { opportunityId: item.opportunityId, title: opportunity?.title ?? fallback?.title ?? null, status: opportunity?.status ?? fallback?.status ?? null,
          organizationName: opportunity?.organizationName ?? null, department: opportunity?.department ?? null, district: opportunity?.district ?? null, publishedAt: opportunity?.publishedAt ?? null, count: 0, reports: [] };
        groups.set(item.opportunityId, group);
      }
      group.count++;
      group.reports.push({ id: item.id, reason: item.reason, comment: item.comment, createdAt: item.createdAt });
    }
    return [...groups.values()];
  }
}

export class ResolveReport {
  constructor(
    private readonly reports: ReportRepositoryPort,
    private readonly opportunities: OpportunityRemovalPort,
    private readonly audit: AuditLogPort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(input: { reportId: string; adminId: string; decision: 'dismiss' | 'uphold'; reason: string }) {
    return this.transactions.run(async () => {
      const report = await this.reports.findById(input.reportId);
      if (!report) throw new NotFoundError('Report');
      report.resolve(input.decision, input.adminId, input.reason, this.clock.now());
      if (input.decision === 'uphold') {
        await this.opportunities.remove(report.opportunityId, { reason: input.reason, origin: 'report', actorId: input.adminId });
        await this.reports.resolveOtherPendingForOpportunity(report.opportunityId, report.id, input.adminId, input.reason, this.clock.now());
      }
      await this.reports.update(report);
      await this.audit.record({ actorId: input.adminId, actorRole: 'admin', action: input.decision === 'uphold' ? 'report.upheld' : 'report.dismissed', resourceType: 'report', resourceId: report.id, outcome: 'allowed', metadata: { opportunityId: report.opportunityId, reason: input.reason } });
      return { id: report.id, status: report.status };
    });
  }
}
