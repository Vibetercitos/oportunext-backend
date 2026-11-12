import type { Report } from '../../domain/report.js';

export interface ReportOpportunityContext {
  id: string;
  title: string;
  status: string;
  organizationName: string;
  department: string | null;
  district: string | null;
  publishedAt: Date | null;
}

export abstract class ReportRepositoryPort {
  abstract findById(id: string): Promise<Report | null>;
  abstract findByOpportunityAndVolunteer(opportunityId: string, volunteerId: string): Promise<Report | null>;
  abstract listPending(): Promise<Report[]>;
  /** Optional in-memory fallback; the database adapter resolves all ids in one read-only query. */
  async opportunityContexts(_ids: string[]): Promise<ReportOpportunityContext[]> { return []; }
  abstract insert(report: Report): Promise<void>;
  abstract update(report: Report): Promise<void>;
  abstract resolveOtherPendingForOpportunity(opportunityId: string, exceptId: string, adminId: string, reason: string, now: Date): Promise<void>;
}
