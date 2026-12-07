import { createHmac, createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import type { Env } from '../../../../shared/config/env.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import { type CountRate, type DateRange, MetricsPort, type MetricsReport } from '../../application/metrics.port.js';

type Row = Record<string, unknown>;
const n = (value: unknown) => Number(value ?? 0);
const rate = (numerator: number, denominator: number): CountRate => ({
  numerator, denominator, rate: denominator ? numerator / denominator : null,
});
const START = `($1::date::timestamp AT TIME ZONE 'America/Lima')`;
const END = `(($2::date + 1)::timestamp AT TIME ZONE 'America/Lima')`;
const ORG = `($3::uuid IS NULL OR o.organization_id = $3::uuid)`;
const TODAY = `(CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date`;

@Injectable()
export class TypeOrmMetricsRepository extends MetricsPort {
  private readonly visitorKey: Buffer;

  constructor(private readonly db: DataSource, config: ConfigService<Env, true>) {
    super();
    this.visitorKey = createHash('sha256').update('metrics-visitor-v1:').update(config.get('JWT_SECRET', { infer: true })).digest();
  }

  async recordView(input: { eventId: string; opportunityId: string; visitorId: string }): Promise<void> {
    const key = createHmac('sha256', this.visitorKey).update(input.visitorId).digest('hex');
    const rows = await this.db.query(`
      INSERT INTO opportunity_views (id, opportunity_id, visitor_key)
      SELECT $1, o.id, $3 FROM opportunities o
      LEFT JOIN organizations org ON org.id = o.organization_id
      WHERE o.id = $2 AND o.status = 'published'
        AND (o.end_date >= ${TODAY} OR (o.origin = 'external' AND o.end_date IS NULL))
        AND (o.origin = 'external' OR org.is_active = true)
      ON CONFLICT (id) DO NOTHING RETURNING id`,
      [input.eventId, input.opportunityId, key]) as Row[];
    if (rows.length === 0 && !(await this.eventExists('opportunity_views', input.eventId))) {
      throw new NotFoundError('Opportunity');
    }
  }

  async recordOutboundClick(input: { eventId: string; opportunityId: string }): Promise<void> {
    const rows = await this.db.query(`
      INSERT INTO external_outbound_clicks (id, opportunity_id)
      SELECT $1, o.id FROM opportunities o
      WHERE o.id = $2 AND o.origin = 'external' AND o.status = 'published'
        AND (o.end_date >= ${TODAY} OR o.end_date IS NULL)
      ON CONFLICT (id) DO NOTHING RETURNING id`,
      [input.eventId, input.opportunityId]) as Row[];
    if (rows.length === 0 && !(await this.eventExists('external_outbound_clicks', input.eventId))) {
      throw new NotFoundError('External opportunity');
    }
  }

  private async eventExists(table: 'opportunity_views' | 'external_outbound_clicks', id: string): Promise<boolean> {
    const rows = await this.db.query(`SELECT 1 FROM ${table} WHERE id = $1`, [id]) as Row[];
    return rows.length > 0;
  }

  async organizationExists(id: string): Promise<boolean> {
    const rows = await this.db.query('SELECT 1 FROM organizations WHERE id = $1', [id]) as Row[];
    return rows.length > 0;
  }

  async report(range: DateRange, organizationId: string | null): Promise<MetricsReport> {
    const p = [range.from, range.to, organizationId];
    const [views, apps, causes, skills, matching, outbound, coverage] = await Promise.all([
      this.db.query(`SELECT o.origin, COUNT(*)::int AS views, COUNT(DISTINCT v.visitor_key)::int AS unique_visitors
        FROM opportunity_views v JOIN opportunities o ON o.id = v.opportunity_id
        WHERE v.viewed_at >= ${START} AND v.viewed_at < ${END} AND ${ORG}
        GROUP BY o.origin`, p) as Promise<Row[]>,
      this.db.query(`SELECT a.status, COUNT(*)::int AS total FROM applications a
        JOIN opportunities o ON o.id = a.opportunity_id
        WHERE a.created_at >= ${START} AND a.created_at < ${END} AND o.origin = 'native' AND ${ORG}
        GROUP BY a.status`, p) as Promise<Row[]>,
      this.db.query(`SELECT o.category AS name, COUNT(*)::int AS total FROM opportunities o
        WHERE o.origin = 'native' AND o.published_at >= ${START} AND o.published_at < ${END}
          AND o.category IS NOT NULL AND ${ORG}
        GROUP BY o.category ORDER BY total DESC, name ASC`, p) as Promise<Row[]>,
      this.db.query(`SELECT lower(btrim(s.skill)) AS name, COUNT(*)::int AS total
        FROM opportunities o CROSS JOIN LATERAL (
          SELECT DISTINCT value AS skill FROM jsonb_array_elements_text(o.skills) AS value
        ) s
        WHERE o.origin = 'native' AND o.published_at >= ${START} AND o.published_at < ${END}
          AND btrim(s.skill) <> '' AND ${ORG}
        GROUP BY lower(btrim(s.skill)) ORDER BY total DESC, name ASC LIMIT 20`, p) as Promise<Row[]>,
      this.db.query(`SELECT COUNT(*)::int AS impressions,
          COUNT(*) FILTER (WHERE r.clicked_at IS NOT NULL)::int AS clicks,
          COUNT(a.id)::int AS attributed_applications,
          COUNT(a.id) FILTER (WHERE a.status = 'accepted')::int AS attributed_acceptances
        FROM recommendations r JOIN opportunities o ON o.id = r.opportunity_id
        LEFT JOIN applications a ON a.recommendation_id = r.id
        WHERE r.created_at >= ${START} AND r.created_at < ${END} AND o.origin = 'native' AND ${ORG}`, p) as Promise<Row[]>,
      this.db.query(`SELECT COUNT(*)::int AS total FROM external_outbound_clicks c
        JOIN opportunities o ON o.id = c.opportunity_id
        WHERE c.clicked_at >= ${START} AND c.clicked_at < ${END} AND ${ORG}`, p) as Promise<Row[]>,
      this.db.query('SELECT family, started_at FROM metrics_measurement') as Promise<Row[]>,
    ]);
    const byOrigin = new Map(views.map((row) => [String(row.origin), row]));
    const byStatus = new Map(apps.map((row) => [String(row.status), n(row.total)]));
    const applications = [...byStatus.values()].reduce((sum, value) => sum + value, 0);
    const accepted = byStatus.get('accepted') ?? 0;
    const rejected = byStatus.get('rejected') ?? 0;
    const withdrawn = byStatus.get('withdrawn') ?? 0;
    const m = matching[0] ?? {};
    const impressions = n(m.impressions);
    const clicks = n(m.clicks);
    const attributedApplications = n(m.attributed_applications);
    const attributedAcceptances = n(m.attributed_acceptances);
    const list = (rows: Row[]) => rows.map((row) => ({ name: String(row.name), count: n(row.total) }));
    return {
      ...range,
      calculatedAt: new Date().toISOString(),
      availableFrom: Object.fromEntries(coverage.map((row) => [String(row.family), new Date(String(row.started_at)).toISOString()])),
      native: {
        views: n(byOrigin.get('native')?.views),
        uniqueVisitors: n(byOrigin.get('native')?.unique_visitors),
        applications, accepted, rejected, withdrawn,
        acceptance: rate(accepted, accepted + rejected),
        withdrawal: rate(withdrawn, applications),
        demand: { causes: list(causes), skills: list(skills) },
        matching: {
          impressions, clicks, attributedApplications, attributedAcceptances,
          clickThrough: rate(clicks, impressions),
          applicationConversion: rate(attributedApplications, clicks),
          acceptanceConversion: rate(attributedAcceptances, attributedApplications),
        },
      },
      external: organizationId ? null : {
        views: n(byOrigin.get('external')?.views),
        uniqueVisitors: n(byOrigin.get('external')?.unique_visitors),
        outboundClicks: n(outbound[0]?.total),
      },
    };
  }

  async purgeOldEvents(): Promise<void> {
    await this.db.query(`DELETE FROM opportunity_views WHERE viewed_at < now() - INTERVAL '12 months'`);
    await this.db.query(`DELETE FROM external_outbound_clicks WHERE clicked_at < now() - INTERVAL '12 months'`);
  }
}
