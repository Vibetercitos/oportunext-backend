import { readFileSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { EmbeddingPort } from '../src/modules/opportunity/application/ports/embedding.port.js';
import type { ExternalOpportunityInput } from '../src/modules/opportunity/application/ports/external-opportunity-catalog.port.js';
import { ClassifyOpportunityFields } from '../src/modules/opportunity/application/use-cases/classify-opportunity-fields.use-case.js';
import { ExternalOpportunityCatalogModule } from '../src/modules/opportunity/external-opportunity-catalog.module.js';
import { loadFieldModel } from '../src/modules/opportunity/infrastructure/out/field-classifier/json-field-classifier.js';
import { login, register } from './support/identity.js';
import {
  type OpportunityTestApp,
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
} from './support/opportunity.js';

interface ParityCase {
  title: string;
  institution: string;
  vector: number[];
  fields: string[];
}

const fixtures = JSON.parse(
  readFileSync(
    'src/modules/opportunity/infrastructure/out/field-classifier/parity-fixtures.json',
    'utf8',
  ),
) as { cases: ParityCase[] };
const model = loadFieldModel();

/** Answers the vector Python used for each fixture title: the real e5 model is not loaded in the e2e. */
class FixtureEmbedder extends EmbeddingPort {
  readonly modelVersion = `multilingual-e5-small-q8@${model.embedding.revision.slice(0, 7)}-single`;

  embed(texts: string[]): Promise<number[][]> {
    return Promise.resolve(
      texts.map((text) => {
        const match = fixtures.cases.find(
          (c) => text === `passage: ${c.title.trim()}. ${c.institution.trim()}`,
        );
        if (!match) throw new Error(`No fixture vector for ${text}`);
        return match.vector;
      }),
    );
  }
}

const scholarship = (
  sourceKey: string,
  title: string,
  institutionName = 'Fundación Carolina (España)',
): ExternalOpportunityInput => ({
  sourceKey,
  type: 'scholarship',
  title,
  institutionName,
  officialUrl: `https://www.fundacioncarolina.es/${sourceKey}`,
  summary: 'Programa de máster.',
  requirements: null,
  deadline: null,
  deadlineEstimated: false,
  funding: 'full',
  destinationCountry: 'España',
  studyLevels: ['masters'],
  eligibility: null,
  remote: false,
});

describe('Clasificación de convocatorias por área académica (e2e)', () => {
  describe('sin embeddings: solo las reglas', () => {
    let t: OpportunityTestApp;
    let db: DataSource;
    const sync = (items: ExternalOpportunityInput[]) =>
      ExternalOpportunityCatalogModule.standalone(db).sync(
        'fundacion_carolina',
        items,
        new Date(),
      );
    const classify = () => t.app.get(ClassifyOpportunityFields).execute();
    const search = (query: string) =>
      t.http().get(`/opportunities${query}`).expect(200);
    const idOf = async (sourceKey: string) =>
      (
        (await db.query('SELECT id FROM opportunities WHERE source_key = $1', [
          sourceKey,
        ])) as { id: string }[]
      )[0].id;

    beforeAll(async () => {
      t = await createOpportunityTestApp();
      db = t.app.get(DataSource);
    });
    beforeEach(async () => {
      await t.reset();
      await sync([
        scholarship('salud', 'Máster Universitario en Salud Pública'),
        scholarship('arte', 'Máster en Historia del Arte'),
        scholarship('mix', 'Gerontología y Sociología del Envejecimiento'),
        scholarship('libre', 'Research Grants in Germany', 'DAAD'),
        scholarship('nada', 'Convocatoria 2026'),
      ]);
    });
    afterAll(async () => {
      await t.app.close();
    });

    it('el job clasifica las externas con las reglas y lo anota', async () => {
      await expect(classify()).resolves.toEqual({
        classified: 5,
        unchanged: 0,
        unclassified: 1,
      });
      const rows = (await db.query(
        `SELECT source_key, fields, field_source, field_model_version, field_confidence
           FROM opportunities ORDER BY source_key`,
      )) as {
        source_key: string;
        fields: string[];
        field_source: string;
        field_model_version: string;
      }[];
      expect(rows.find((r) => r.source_key === 'salud')).toMatchObject({
        fields: ['medical_sciences'],
        field_source: 'model',
        field_model_version: 'rules-v1',
        field_confidence: null,
      });
      await expect(classify()).resolves.toEqual({
        classified: 0,
        unchanged: 5,
        unclassified: 0,
      });
    });

    it('filtra por área; any_field entra en todo filtro y lo sin clasificar en ninguno', async () => {
      await classify();
      const titles = async (query: string) =>
        ((await search(query)).body.items as { title: string }[])
          .map((item) => item.title)
          .sort();
      expect(await titles('?field=medical_sciences')).toEqual([
        'Gerontología y Sociología del Envejecimiento',
        'Máster Universitario en Salud Pública',
        'Research Grants in Germany',
      ]);
      expect(await titles('?field=humanities,social_sciences')).toEqual([
        'Gerontología y Sociología del Envejecimiento',
        'Máster en Historia del Arte',
        'Research Grants in Germany',
      ]);
      expect(await titles('?field=humanities&type=volunteering')).toEqual([]);
      expect((await search('')).body.total).toBe(5);
    });

    it('un área desconocida responde 400 VALIDATION_ERROR', async () => {
      const response = await t
        .http()
        .get('/opportunities?field=astrology')
        .expect(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('muestra el área en el resultado y el detalle, sin datos internos', async () => {
      await classify();
      const [item] = (await search('?field=medical_sciences&q=salud')).body
        .items as Record<string, unknown>[];
      expect(item.fields).toEqual(['medical_sciences']);
      const detail = await t
        .http()
        .get(`/opportunities/${await idOf('salud')}`)
        .expect(200);
      expect(detail.body.fields).toEqual(['medical_sciences']);
      for (const body of [item, detail.body as Record<string, unknown>]) {
        expect(body).not.toHaveProperty('fieldConfidence');
        expect(body).not.toHaveProperty('fieldSource');
        expect(body).not.toHaveProperty('fieldModelVersion');
      }
    });

    it('una convocatoria nativa no tiene área', async () => {
      const { manager } = await adminAndManager(t);
      const created = await t
        .http()
        .post('/opportunities')
        .set('Authorization', bearer(manager))
        .send(completeOpportunity())
        .expect(201);
      await t
        .http()
        .post(`/opportunities/${created.body.id}/publish`)
        .set('Authorization', bearer(manager))
        .expect(200);
      await classify();
      const detail = await t
        .http()
        .get(`/opportunities/${created.body.id}`)
        .expect(200);
      expect(detail.body.fields).toEqual([]);
    });

    it('cola de revisión: solo administradores; lo de las reglas o sin área está en la cola', async () => {
      await classify();
      const { admin, manager } = await adminAndManager(t);
      const queue = await t
        .http()
        .get('/admin/opportunities/field-review?page=1&pageSize=10')
        .set('Authorization', bearer(admin))
        .expect(200);
      expect(queue.body.total).toBe(5);
      expect(queue.body.items[0]).toMatchObject({
        confidence: null,
        modelVersion: 'rules-v1',
      });
      expect(queue.body.items[0]).toHaveProperty('institution');

      await register(t, 'voluntaria@correo.pe').expect(201);
      const volunteer = await login(t, 'voluntaria@correo.pe');
      for (const session of [volunteer, manager]) {
        const forbidden = await t
          .http()
          .get('/admin/opportunities/field-review')
          .set('Authorization', bearer(session))
          .expect(403);
        expect(forbidden.body.code).toBe('FORBIDDEN');
      }
    });

    it('corrección manual: queda manual, sale de la cola y ni el job ni la ingesta la cambian', async () => {
      await classify();
      const { admin } = await adminAndManager(t);
      const id = await idOf('arte');
      await t
        .http()
        .put(`/admin/opportunities/${id}/fields`)
        .set('Authorization', bearer(admin))
        .send({ fields: ['social_sciences'] })
        .expect(204);

      const queue = await t
        .http()
        .get('/admin/opportunities/field-review?pageSize=100')
        .set('Authorization', bearer(admin))
        .expect(200);
      expect(
        (queue.body.items as { id: string }[]).map((item) => item.id),
      ).not.toContain(id);

      await sync([
        scholarship('arte', 'Máster en Historia del Arte Contemporáneo'),
      ]);
      await classify();
      const [row] = (await db.query(
        'SELECT fields, field_source, title FROM opportunities WHERE id = $1',
        [id],
      )) as {
        fields: string[];
        field_source: string;
        title: string;
      }[];
      expect(row).toEqual({
        fields: ['social_sciences'],
        field_source: 'manual',
        title: 'Máster en Historia del Arte Contemporáneo',
      });
    });

    it('corrección inválida, de una nativa o de una inexistente: 400 / 400 / 404', async () => {
      const { admin, manager } = await adminAndManager(t);
      const id = await idOf('arte');
      const put = (target: string, fields: unknown) =>
        t
          .http()
          .put(`/admin/opportunities/${target}/fields`)
          .set('Authorization', bearer(admin))
          .send({ fields });

      for (const fields of [
        ['astrology'],
        ['engineering', 'humanities', 'social_sciences'],
        ['any_field', 'humanities'],
      ]) {
        const response = await put(id, fields).expect(400);
        expect(response.body.code).toBe('VALIDATION_ERROR');
      }
      const native = await t
        .http()
        .post('/opportunities')
        .set('Authorization', bearer(manager))
        .send(completeOpportunity())
        .expect(201);
      expect(
        (await put(native.body.id as string, ['social_sciences']).expect(400))
          .body.code,
      ).toBe('VALIDATION_ERROR');
      await put('00000000-0000-4000-8000-000000000000', [
        'social_sciences',
      ]).expect(404);

      const [row] = (await db.query(
        'SELECT field_source FROM opportunities WHERE id = $1',
        [id],
      )) as {
        field_source: string | null;
      }[];
      expect(row.field_source).toBeNull();
    });
  });

  describe('con el modelo entrenado', () => {
    let t: OpportunityTestApp;
    let db: DataSource;

    beforeAll(async () => {
      t = await createOpportunityTestApp({ embedder: new FixtureEmbedder() });
      db = t.app.get(DataSource);
    });
    afterAll(async () => {
      await t.app.close();
    });

    it('clasifica igual que Python, con confianza y la versión del modelo', async () => {
      await t.reset();
      const cases = fixtures.cases.slice(0, 5);
      await ExternalOpportunityCatalogModule.standalone(db).sync(
        'fundacion_carolina',
        cases.map((c, k) => scholarship(`f${k}`, c.title, c.institution)),
        new Date(),
      );
      await t.app.get(ClassifyOpportunityFields).execute();
      const rows = (await db.query(
        `SELECT title, fields, field_model_version, field_confidence FROM opportunities`,
      )) as {
        title: string;
        fields: string[];
        field_model_version: string;
        field_confidence: number;
      }[];
      for (const c of cases) {
        const row = rows.find((r) => r.title === c.title)!;
        expect(row.fields).toEqual(c.fields);
        expect(row.field_model_version).toBe(model.version);
        expect(row.field_confidence).toBeGreaterThan(0);
      }
    });
  });
});
