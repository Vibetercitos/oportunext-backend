import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  Page,
  PageQuery,
} from '../../../../../shared/application/pagination.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type FieldCandidate,
  type FieldClassificationRecord,
  type FieldReviewItem,
  OpportunityFieldRepositoryPort,
} from '../../../application/ports/opportunity-field.repository.port.js';
import type { OpportunityField } from '../../../domain/opportunity-field.js';

/** Visible external opportunity on a Lima date (same rule as the search). */
const VISIBLE_EXTERNAL = `o.origin = 'external'
  AND o.status = 'published'
  AND (o.end_date >= $1 OR o.end_date IS NULL)`;

interface CandidateRow {
  id: string;
  title: string;
  institution_name: string | null;
  field_input_hash: string | null;
  field_model_version: string | null;
}

interface ReviewRow {
  id: string;
  title: string;
  institution_name: string | null;
  source: string | null;
  official_url: string | null;
  fields: OpportunityField[];
  field_confidence: number | null;
  field_model_version: string | null;
  field_classified_at: Date | null;
  total: string;
}

/** The academic-field columns of `opportunities`, with plain SQL (D5, D6). */
@Injectable()
export class TypeOrmOpportunityFields extends OpportunityFieldRepositoryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  async candidates(today: string): Promise<FieldCandidate[]> {
    const rows: CandidateRow[] = await this.manager.query(
      `SELECT o.id, o.title, o.institution_name, o.field_input_hash, o.field_model_version
         FROM opportunities o
        WHERE ${VISIBLE_EXTERNAL}
          AND o.field_source IS DISTINCT FROM 'manual'
        ORDER BY o.id`,
      [today],
    );
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      institution: row.institution_name,
      inputHash: row.field_input_hash,
      modelVersion: row.field_model_version,
    }));
  }

  async saveClassifications(
    records: FieldClassificationRecord[],
  ): Promise<void> {
    for (const record of records) {
      // A correction made between reading and writing is not lost.
      await this.manager.query(
        `UPDATE opportunities
            SET fields = $2, field_confidence = $3, field_model_version = $4,
                field_input_hash = $5, field_source = 'model', field_classified_at = $6
          WHERE id = $1 AND field_source IS DISTINCT FROM 'manual'`,
        [
          record.opportunityId,
          record.fields,
          record.confidence,
          record.modelVersion,
          record.inputHash,
          record.classifiedAt,
        ],
      );
    }
  }

  async reviewQueue(
    threshold: number,
    today: string,
    page: PageQuery,
  ): Promise<Page<FieldReviewItem>> {
    const rows: ReviewRow[] = await this.manager.query(
      `SELECT o.id, o.title, o.institution_name, o.source, o.official_url, o.fields,
              o.field_confidence, o.field_model_version, o.field_classified_at,
              count(*) OVER () AS total
         FROM opportunities o
        WHERE ${VISIBLE_EXTERNAL}
          AND o.field_source = 'model'
          AND (o.fields = '{}' OR o.field_confidence IS NULL OR o.field_confidence < $2)
        ORDER BY o.field_confidence ASC NULLS FIRST, o.id
        LIMIT $3 OFFSET $4`,
      [today, threshold, page.pageSize, (page.page - 1) * page.pageSize],
    );
    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        institution: row.institution_name,
        source: row.source,
        officialUrl: row.official_url,
        fields: row.fields,
        confidence: row.field_confidence,
        modelVersion: row.field_model_version,
        classifiedAt: row.field_classified_at,
      })),
      total: rows.length > 0 ? Number(rows[0].total) : 0,
      page: page.page,
      pageSize: page.pageSize,
    };
  }

  async originOf(id: string): Promise<'native' | 'external' | null> {
    const rows: { origin: 'native' | 'external' }[] = await this.manager.query(
      `SELECT origin FROM opportunities WHERE id = $1`,
      [id],
    );
    return rows[0]?.origin ?? null;
  }

  async saveManual(
    id: string,
    fields: OpportunityField[],
    at: Date,
  ): Promise<void> {
    await this.manager.query(
      `UPDATE opportunities
          SET fields = $2, field_source = 'manual', field_confidence = NULL,
              field_model_version = NULL, field_classified_at = $3
        WHERE id = $1`,
      [id, fields, at],
    );
  }
}
