import { Clock } from '../../../../shared/application/clock.port.js';
import { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { AuditLogPort, type AuditEventInput } from '../../../audit/application/ports/audit-log.port.js';
import { OpportunityPort, type OpportunityForApplication } from '../../../opportunity/application/ports/opportunity.port.js';
import { ReportRepositoryPort } from '../ports/report.repository.port.js';
import { OpportunityRemovalPort, type RemovalOrigin } from '../ports/opportunity-removal.port.js';
import { Report, ReportAlreadyExistsError, ReportAlreadyResolvedError } from '../../domain/report.js';
import { CreateReport, ListPendingReports, ResolveReport } from './report.use-cases.js';

class FixedClock extends Clock { now() { return new Date('2026-11-12T12:00:00Z'); } }
class ImmediateTransactions extends TransactionManager { run<T>(work: () => Promise<T>) { return work(); } }
class MemoryReports extends ReportRepositoryPort {
  rows = new Map<string, Report>();
  async findById(id: string) { return this.rows.get(id) ?? null; }
  async findByOpportunityAndVolunteer(opportunityId: string, volunteerId: string) {
    return [...this.rows.values()].find((r) => { const p = r.toProps(); return p.opportunityId === opportunityId && p.volunteerId === volunteerId; }) ?? null;
  }
  async listPending() { return [...this.rows.values()].filter((r) => r.status === 'pending'); }
  async insert(report: Report) { this.rows.set(report.id, report); }
  async update(report: Report) { this.rows.set(report.id, report); }
  async resolveOtherPendingForOpportunity(opportunityId: string, exceptId: string, adminId: string, reason: string, now: Date) {
    for (const report of this.rows.values()) if (report.opportunityId === opportunityId && report.id !== exceptId && report.status === 'pending') report.resolve('uphold', adminId, reason, now);
  }
}
class FakeOpportunities extends OpportunityPort {
  item: OpportunityForApplication | null = { id: 'opp-1', organizationId: 'org-1', title: 'Taller', status: 'published', acceptsApplications: true };
  async findForApplication() { return this.item; }
}
class FakeRemovals extends OpportunityRemovalPort {
  calls: { opportunityId: string; origin: RemovalOrigin; reason: string; actorId: string }[] = [];
  async remove(opportunityId: string, params: { reason: string; origin: RemovalOrigin; actorId: string }) { this.calls.push({ opportunityId, ...params }); }
}
class FakeAudit extends AuditLogPort {
  events: AuditEventInput[] = [];
  async record(input: AuditEventInput) { this.events.push(input); return { ...input, id: crypto.randomUUID(), occurredAt: new Date(), metadata: input.metadata ?? {} }; }
  async listForUser(_id: string, page: number, pageSize: number) { return { items: [], total: 0, page, pageSize }; }
}

describe('Moderation reports', () => {
  const clock = new FixedClock();
  it('rejects an invalid transition and requires a comment for other', () => {
    expect(() => Report.create({ opportunityId: 'opp-1', volunteerId: 'vol-1', reason: 'other' }, clock.now())).toThrow();
    const report = Report.create({ opportunityId: 'opp-1', volunteerId: 'vol-1', reason: 'misleading' }, clock.now());
    report.resolve('dismiss', 'admin-1', 'No evidence', clock.now());
    expect(() => report.resolve('uphold', 'admin-1', 'Late', clock.now())).toThrow(ReportAlreadyResolvedError);
  });

  it('accepts three reports without removing the opportunity and never exposes volunteers in the pending list', async () => {
    const reports = new MemoryReports();
    const opportunities = new FakeOpportunities();
    const create = new CreateReport(reports, opportunities, clock);
    for (const volunteerId of ['vol-1', 'vol-2', 'vol-3']) await create.execute({ opportunityId: 'opp-1', volunteerId, reason: 'misleading' });
    await expect(create.execute({ opportunityId: 'opp-1', volunteerId: 'vol-1', reason: 'misleading' })).rejects.toThrow(ReportAlreadyExistsError);
    const groups = await new ListPendingReports(reports, opportunities).execute();
    expect(groups).toMatchObject([{ opportunityId: 'opp-1', title: 'Taller', count: 3 }]);
    expect(JSON.stringify(groups)).not.toContain('vol-1');
    expect(opportunities.item?.status).toBe('published');
  });

  it('dismisses without removal, then upholds and clears the remaining pending reports', async () => {
    const reports = new MemoryReports();
    const opportunities = new FakeOpportunities();
    const create = new CreateReport(reports, opportunities, clock);
    const first = await create.execute({ opportunityId: 'opp-1', volunteerId: 'vol-1', reason: 'misleading' });
    const second = await create.execute({ opportunityId: 'opp-1', volunteerId: 'vol-2', reason: 'charges_money' });
    const third = await create.execute({ opportunityId: 'opp-1', volunteerId: 'vol-3', reason: 'expired' });
    const removals = new FakeRemovals();
    const audit = new FakeAudit();
    const resolve = new ResolveReport(reports, removals, audit, new ImmediateTransactions(), clock);
    await resolve.execute({ reportId: first.id, adminId: 'admin-1', decision: 'dismiss', reason: 'No evidence' });
    expect(removals.calls).toHaveLength(0);
    expect(audit.events.at(-1)?.action).toBe('report.dismissed');
    await resolve.execute({ reportId: second.id, adminId: 'admin-1', decision: 'uphold', reason: 'Charges volunteers' });
    expect(removals.calls).toEqual([{ opportunityId: 'opp-1', origin: 'report', reason: 'Charges volunteers', actorId: 'admin-1' }]);
    expect((await reports.findById(third.id))?.status).toBe('upheld');
    expect(await reports.listPending()).toEqual([]);
    expect(audit.events.at(-1)?.action).toBe('report.upheld');
  });
});
