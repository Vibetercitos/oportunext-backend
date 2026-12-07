import type { Actor } from '../../../shared/domain/actor.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../shared/domain/application-error.js';
import type { DateRange, MetricsPort, MetricsReport } from './metrics.port.js';

const DAY_MS = 86_400_000;
const LIMA_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function validateMetricsRange(range: DateRange, now = new Date()): void {
  const from = Date.parse(`${range.from}T00:00:00Z`);
  const to = Date.parse(`${range.to}T00:00:00Z`);
  const today = Date.parse(`${LIMA_DATE.format(now)}T00:00:00Z`);
  const earliest = new Date(today);
  earliest.setUTCFullYear(earliest.getUTCFullYear() - 1);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from > to ||
    (to - from) / DAY_MS + 1 > 90 || to > today || from < earliest.getTime()) {
    throw new ValidationError([{ field: 'from/to', message: 'El rango debe tener hasta 90 días y estar dentro de los últimos 12 meses.' }]);
  }
}

export class RecordOpportunityView {
  constructor(private readonly metrics: MetricsPort) {}
  execute(input: { eventId: string; opportunityId: string; visitorId: string }): Promise<void> {
    return this.metrics.recordView(input);
  }
}

export class RecordOutboundClick {
  constructor(private readonly metrics: MetricsPort) {}
  execute(input: { eventId: string; opportunityId: string }): Promise<void> {
    return this.metrics.recordOutboundClick(input);
  }
}

export class GetMetricsReport {
  constructor(private readonly metrics: MetricsPort) {}

  async forManager(actor: Actor, range: DateRange): Promise<MetricsReport> {
    if (actor.role !== 'manager' || !actor.orgId) throw new ForbiddenError();
    validateMetricsRange(range);
    return this.metrics.report(range, actor.orgId);
  }

  async forAdmin(actor: Actor, range: DateRange, organizationId: string | null): Promise<MetricsReport> {
    if (actor.role !== 'admin') throw new ForbiddenError();
    validateMetricsRange(range);
    if (organizationId && !(await this.metrics.organizationExists(organizationId))) throw new NotFoundError('Organization');
    return this.metrics.report(range, organizationId);
  }
}
