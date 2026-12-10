import { describe, expect, it } from 'vitest';
import type { PageQuery } from '../../../../shared/application/pagination.js';
import type { OpportunityField } from '../../domain/opportunity-field.js';
import {
  type FieldCandidate,
  type FieldClassificationRecord,
  type FieldReviewItem,
  OpportunityFieldRepositoryPort,
} from '../ports/opportunity-field.repository.port.js';
import {
  FakeFieldClassifier,
  FixedClock,
} from '../testing/in-memory-adapters.js';
import {
  ClassifyOpportunityFields,
  fieldInputHash,
} from './classify-opportunity-fields.use-case.js';
import { CorrectOpportunityFields } from './opportunity-field-review.use-cases.js';

interface Row {
  id: string;
  title: string;
  institution: string | null;
  origin: 'native' | 'external';
  fields: OpportunityField[];
  source: 'model' | 'manual' | null;
  inputHash: string | null;
  modelVersion: string | null;
}

class InMemoryFields extends OpportunityFieldRepositoryPort {
  today: string | null = null;
  writes = 0;

  constructor(public rows: Row[]) {
    super();
  }

  async candidates(today: string): Promise<FieldCandidate[]> {
    this.today = today;
    return this.rows
      .filter((row) => row.origin === 'external' && row.source !== 'manual')
      .map(({ id, title, institution, inputHash, modelVersion }) => ({
        id,
        title,
        institution,
        inputHash,
        modelVersion,
      }));
  }

  async saveClassifications(
    records: FieldClassificationRecord[],
  ): Promise<void> {
    for (const record of records) {
      const row = this.rows.find((r) => r.id === record.opportunityId)!;
      if (row.source === 'manual') continue;
      Object.assign(row, {
        fields: record.fields,
        source: 'model',
        inputHash: record.inputHash,
        modelVersion: record.modelVersion,
      });
      this.writes++;
    }
  }

  reviewQueue(
    _threshold: number,
    _today: string,
    page: PageQuery,
  ): Promise<{
    items: FieldReviewItem[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    return Promise.resolve({ items: [], total: 0, ...page });
  }

  async originOf(id: string): Promise<'native' | 'external' | null> {
    return this.rows.find((r) => r.id === id)?.origin ?? null;
  }

  async saveManual(id: string, fields: OpportunityField[]): Promise<void> {
    Object.assign(
      this.rows.find((r) => r.id === id)!,
      { fields, source: 'manual', modelVersion: null },
    );
  }
}

const external = (id: string, title: string): Row => ({
  id,
  title,
  institution: 'Fundación Carolina (España)',
  origin: 'external',
  fields: [],
  source: null,
  inputHash: null,
  modelVersion: null,
});

function setup(rows: Row[]) {
  const repository = new InMemoryFields(rows);
  const classifier = new FakeFieldClassifier();
  const clock = new FixedClock(new Date('2026-12-10T03:00:00Z'));
  return {
    repository,
    classifier,
    job: new ClassifyOpportunityFields(repository, classifier, clock),
    correct: new CorrectOpportunityFields(repository, clock),
  };
}

describe('Job de clasificación por área', () => {
  it('primera corrida: clasifica las externas y no toca las nativas', async () => {
    const native: Row = {
      ...external('n1', 'Voluntariado en salud'),
      origin: 'native',
      institution: null,
    };
    const { repository, job } = setup([
      external('e1', 'Máster Universitario en Salud Pública'),
      external('e2', 'Convocatoria 2026'),
      native,
    ]);
    await expect(job.execute()).resolves.toEqual({
      classified: 2,
      unchanged: 0,
      unclassified: 1,
    });
    expect(repository.today).toBe('2026-12-09');
    expect(repository.rows[0]).toMatchObject({
      fields: ['medical_sciences'],
      source: 'model',
      modelVersion: 'fields-test',
    });
    expect(repository.rows[0].inputHash).toBe(
      fieldInputHash(
        'Máster Universitario en Salud Pública',
        'Fundación Carolina (España)',
      ),
    );
    expect(native.source).toBeNull();
  });

  it('segunda corrida sin cambios: no clasifica ni escribe nada', async () => {
    const { repository, classifier, job } = setup([
      external('e1', 'Máster en Historia del Arte'),
    ]);
    await job.execute();
    classifier.calls = [];
    await expect(job.execute()).resolves.toEqual({
      classified: 0,
      unchanged: 1,
      unclassified: 0,
    });
    expect(classifier.calls).toEqual([]);
    expect(repository.writes).toBe(1);
  });

  it('versión nueva del modelo: vuelve a clasificar todo', async () => {
    const { classifier, job } = setup([
      external('e1', 'Máster en Historia'),
      external('e2', 'MBA'),
    ]);
    await job.execute();
    classifier.modelVersion = 'fields-test-2';
    await expect(job.execute()).resolves.toMatchObject({
      classified: 2,
      unchanged: 0,
    });
  });

  it('título cambiado: vuelve a clasificar solo esa', async () => {
    const { repository, job } = setup([
      external('e1', 'Máster en Historia'),
      external('e2', 'MBA'),
    ]);
    await job.execute();
    repository.rows[0].title = 'Máster en Ingeniería Mecatrónica';
    await expect(job.execute()).resolves.toMatchObject({
      classified: 1,
      unchanged: 1,
    });
    expect(repository.rows[0].fields).toEqual(['engineering']);
  });

  it('respeta la corrección manual aunque cambien el modelo y el título', async () => {
    const { repository, classifier, job, correct } = setup([
      external('e1', 'Máster en Historia'),
    ]);
    await job.execute();
    await correct.execute('e1', ['social_sciences']);
    classifier.modelVersion = 'fields-test-2';
    repository.rows[0].title = 'Máster en Ingeniería';
    await expect(job.execute()).resolves.toEqual({
      classified: 0,
      unchanged: 0,
      unclassified: 0,
    });
    expect(repository.rows[0]).toMatchObject({
      fields: ['social_sciences'],
      source: 'manual',
    });
  });
});

describe('Corrección manual del área', () => {
  it.each([
    [['astrology']],
    [['engineering', 'humanities', 'social_sciences']],
    [['any_field', 'engineering']],
    [[]],
  ])('rechaza %j con VALIDATION_ERROR y no cambia nada', async (fields) => {
    const { repository, correct } = setup([
      external('e1', 'Máster en Historia'),
    ]);
    await expect(correct.execute('e1', fields)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    expect(repository.rows[0].source).toBeNull();
  });

  it('una convocatoria nativa responde VALIDATION_ERROR', async () => {
    const { correct } = setup([
      { ...external('n1', 'Voluntariado'), origin: 'native' },
    ]);
    await expect(
      correct.execute('n1', ['social_sciences']),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('una convocatoria inexistente responde NOT_FOUND', async () => {
    const { correct } = setup([]);
    await expect(
      correct.execute('nope', ['social_sciences']),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
