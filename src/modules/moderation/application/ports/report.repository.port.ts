import type { Report } from '../../domain/report.js';

export abstract class ReportRepositoryPort {
  abstract findById(id: string): Promise<Report | null>;
  abstract findByOpportunityAndVolunteer(opportunityId: string, volunteerId: string): Promise<Report | null>;
  abstract listPending(): Promise<Report[]>;
  abstract insert(report: Report): Promise<void>;
  abstract update(report: Report): Promise<void>;
  abstract resolveOtherPendingForOpportunity(opportunityId: string, exceptId: string, adminId: string, reason: string, now: Date): Promise<void>;
}
