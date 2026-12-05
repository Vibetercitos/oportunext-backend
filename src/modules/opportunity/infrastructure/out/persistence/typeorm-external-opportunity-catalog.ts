import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import {
  ExternalOpportunityCatalogPort,
  type ExternalOpportunityInput,
  type IngestionResult,
} from '../../../application/ports/external-opportunity-catalog.port.js';
import { FIELD_LIMITS } from '../../../domain/opportunity.js';

/** Marks the removals made by ingestion, so a call that comes back is republished. */
export const SOURCE_GONE_REASON = 'Ya no aparece en la fuente oficial.';

const cut = (text: string | null, max: number) =>
  text === null ? null : text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

/** Upserts the external opportunities of one source in a single transaction. */
export class TypeOrmExternalOpportunityCatalog extends ExternalOpportunityCatalogPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async sync(source: string, items: ExternalOpportunityInput[], now: Date): Promise<IngestionResult> {
    return this.dataSource.transaction(async (manager) => {
      let created = 0;
      let updated = 0;
      for (const item of items) {
        const rows = (await manager.query(
          `INSERT INTO opportunities (id, origin, type, status, title, description, requirements, skills,
             modality, end_date, institution_name, official_url, funding, destination_country, study_levels,
             eligibility, source, source_key, last_checked_at, published_at, created_at, updated_at,
             deadline_estimated)
           VALUES ($1, 'external', $2, 'published', $3, $4, $5, '[]', $6, $7, $8, $9, $10, $11, $12::jsonb,
             $13, $14, $15, $16, $16, $16, $16, $18)
           ON CONFLICT (source, source_key) WHERE source IS NOT NULL DO UPDATE SET
             type = EXCLUDED.type, title = EXCLUDED.title, description = EXCLUDED.description,
             requirements = EXCLUDED.requirements, modality = EXCLUDED.modality, end_date = EXCLUDED.end_date,
             deadline_estimated = EXCLUDED.deadline_estimated,
             institution_name = EXCLUDED.institution_name, official_url = EXCLUDED.official_url,
             funding = EXCLUDED.funding, destination_country = EXCLUDED.destination_country,
             study_levels = EXCLUDED.study_levels, eligibility = EXCLUDED.eligibility,
             last_checked_at = EXCLUDED.last_checked_at, updated_at = EXCLUDED.updated_at,
             status = CASE WHEN opportunities.status = 'removed' AND opportunities.removal_reason = $17
               THEN 'published'::opportunity_status ELSE opportunities.status END,
             removal_reason = CASE WHEN opportunities.removal_reason = $17 THEN NULL ELSE opportunities.removal_reason END,
             removal_origin = CASE WHEN opportunities.removal_reason = $17 THEN NULL ELSE opportunities.removal_origin END,
             removed_at = CASE WHEN opportunities.removal_reason = $17 THEN NULL ELSE opportunities.removed_at END
           RETURNING (xmax = 0) AS inserted`,
          [
            randomUUID(),
            item.type,
            cut(item.title, FIELD_LIMITS.titleMax),
            cut(item.summary, FIELD_LIMITS.descriptionMax),
            cut(item.requirements, FIELD_LIMITS.requirementsMax),
            item.remote ? 'remote' : null,
            item.deadline,
            cut(item.institutionName, 200),
            item.officialUrl,
            item.funding,
            cut(item.destinationCountry, 80),
            JSON.stringify(item.studyLevels),
            cut(item.eligibility, 300),
            source,
            item.sourceKey,
            now,
            SOURCE_GONE_REASON,
            item.deadlineEstimated,
          ],
        )) as { inserted: boolean }[];
        if (rows[0]?.inserted) created += 1;
        else updated += 1;
      }
      const retired = (await manager.query(
        `UPDATE opportunities SET status = 'removed', removal_origin = 'admin', removal_reason = $3,
           removed_at = $2, updated_at = $2
         WHERE source = $1 AND status = 'published' AND NOT (source_key = ANY($4::text[]))
         RETURNING id`,
        [source, now, SOURCE_GONE_REASON, items.map((item) => item.sourceKey)],
      )) as [unknown[], number] | unknown[];
      const retiredCount = Array.isArray(retired[0]) ? (retired as [unknown[], number])[1] : retired.length;
      return { created, updated, retired: retiredCount };
    });
  }
}
