import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AdminOverviewPort, type OrganizationOverview, type UserOverview } from '../../../application/ports/admin-overview.port.js';

type OrganizationRow = { id: string; department: string | null; district: string | null; opportunity_count: string; removed_count: string; application_count: string };
type OpportunityRow = { id: string; title: string; status: string };
type UserRow = { id: string; first_name: string | null; last_name: string | null; department: string | null; district: string | null; has_cv: boolean; has_profile: boolean; application_count: string; accepted_count: string; report_count: string; last_title: string | null; last_created_at: Date | null };

@Injectable()
export class TypeOrmAdminOverview extends AdminOverviewPort {
  constructor(private readonly dataSource: DataSource) { super(); }

  async organization(id: string): Promise<OrganizationOverview | null> {
    const rows = await this.dataSource.query(`
      SELECT org.id, org.department, org.district,
        (SELECT COUNT(*) FROM opportunities o WHERE o.organization_id = org.id) AS opportunity_count,
        (SELECT COUNT(*) FROM opportunities o WHERE o.organization_id = org.id AND o.status = 'removed') AS removed_count,
        (SELECT COUNT(*) FROM applications a JOIN opportunities o ON o.id = a.opportunity_id WHERE o.organization_id = org.id) AS application_count
      FROM organizations org WHERE org.id = $1`, [id]) as OrganizationRow[];
    const row = rows[0];
    if (!row) return null;
    const opportunities = await this.dataSource.query(`
      SELECT id, title,
        CASE WHEN status = 'published' AND end_date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date THEN 'closed' ELSE status::text END AS status
      FROM opportunities WHERE organization_id = $1 ORDER BY created_at DESC, id ASC LIMIT 10`, [id]) as OpportunityRow[];
    return { id: row.id, department: row.department, district: row.district, opportunityCount: Number(row.opportunity_count), removedCount: Number(row.removed_count), applicationCount: Number(row.application_count), opportunities };
  }

  async user(id: string): Promise<UserOverview | null> {
    const rows = await this.dataSource.query(`
      SELECT u.id, p.first_name, p.last_name, p.department, p.district, (p.cv_key IS NOT NULL) AS has_cv, (p.user_id IS NOT NULL) AS has_profile,
        (SELECT COUNT(*) FROM applications a WHERE a.volunteer_id = u.id) AS application_count,
        (SELECT COUNT(*) FROM applications a WHERE a.volunteer_id = u.id AND a.status = 'accepted') AS accepted_count,
        (SELECT COUNT(*) FROM denuncias d WHERE d.voluntario_id = u.id) AS report_count,
        (SELECT o.title FROM applications a JOIN opportunities o ON o.id = a.opportunity_id WHERE a.volunteer_id = u.id ORDER BY a.created_at DESC LIMIT 1) AS last_title,
        (SELECT a.created_at FROM applications a WHERE a.volunteer_id = u.id ORDER BY a.created_at DESC LIMIT 1) AS last_created_at
      FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.role IN ('volunteer', 'manager')`, [id]) as UserRow[];
    const row = rows[0];
    if (!row) return null;
    const displayName = [row.first_name, row.last_name].filter(Boolean).join(' ') || null;
    return { id: row.id, displayName, department: row.department, district: row.district, hasCv: row.has_cv, hasProfile: row.has_profile, applicationCount: Number(row.application_count), acceptedCount: Number(row.accepted_count), reportCount: Number(row.report_count), lastApplication: row.last_title && row.last_created_at ? { title: row.last_title, createdAt: row.last_created_at } : null };
  }
}
