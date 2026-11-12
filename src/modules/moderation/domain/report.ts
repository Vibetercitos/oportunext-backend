import { ApplicationError, ValidationError } from '../../../shared/domain/application-error.js';

export const REPORT_REASONS = ['misleading', 'charges_money', 'inappropriate', 'expired', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = 'pending' | 'dismissed' | 'upheld';

export class ReportAlreadyExistsError extends ApplicationError {
  readonly kind = 'conflict';
  readonly code = 'REPORT_ALREADY_EXISTS';
  constructor() { super('You have already reported this opportunity'); }
}

export class ReportAlreadyResolvedError extends ApplicationError {
  readonly kind = 'conflict';
  readonly code = 'REPORT_ALREADY_RESOLVED';
  constructor() { super('Report has already been resolved'); }
}

export interface ReportProps {
  id: string;
  opportunityId: string;
  volunteerId: string;
  reason: ReportReason;
  comment: string | null;
  status: ReportStatus;
  resolutionReason: string | null;
  resolvedBy: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
}

export class Report {
  private constructor(private readonly props: ReportProps) {}

  static create(input: { opportunityId: string; volunteerId: string; reason: ReportReason; comment?: string | null }, now: Date): Report {
    const comment = input.comment?.trim() || null;
    if (!REPORT_REASONS.includes(input.reason)) throw new ValidationError([{ field: 'reason', message: 'Invalid reason' }]);
    if (input.reason === 'other' && !comment) throw new ValidationError([{ field: 'comment', message: 'Required for other reason' }]);
    if (comment && comment.length > 1000) throw new ValidationError([{ field: 'comment', message: 'Too long' }]);
    return new Report({ id: crypto.randomUUID(), opportunityId: input.opportunityId, volunteerId: input.volunteerId, reason: input.reason, comment, status: 'pending', resolutionReason: null, resolvedBy: null, createdAt: now, resolvedAt: null });
  }

  static restore(props: ReportProps): Report { return new Report({ ...props }); }
  toProps(): ReportProps { return { ...this.props }; }
  get id() { return this.props.id; }
  get opportunityId() { return this.props.opportunityId; }
  get status() { return this.props.status; }

  resolve(decision: 'dismiss' | 'uphold', adminId: string, reason: string, now: Date): void {
    if (this.props.status !== 'pending') throw new ReportAlreadyResolvedError();
    const resolutionReason = reason.trim();
    if (!resolutionReason || resolutionReason.length > 500) throw new ValidationError([{ field: 'reason', message: 'Required, maximum 500 characters' }]);
    this.props.status = decision === 'uphold' ? 'upheld' : 'dismissed';
    this.props.resolutionReason = resolutionReason;
    this.props.resolvedBy = adminId;
    this.props.resolvedAt = now;
  }
}
