import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { RefreshOpportunityEmbeddings } from '../src/modules/opportunity/application/use-cases/refresh-opportunity-embeddings.use-case.js';
import { ConceptEmbedder } from './support/concept-embedder.js';
import { login, register, type Session } from './support/identity.js';
import { EmbeddingPort } from '../src/modules/opportunity/application/ports/embedding.port.js';
import {
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
  daysFromToday,
  type OpportunityTestApp,
} from './support/opportunity.js';

/** Vectors of the wrong dimension: pgvector rejects the semantic query. */
class WrongDimensionEmbedder extends EmbeddingPort {
  readonly modelVersion = 'concepts-v1';

  embed(texts: string[]): Promise<number[][]> {
    return Promise.resolve(texts.map(() => [1, 0, 0]));
  }
}

/**
 * Semantic search (openspec add-busqueda-semantica), with a deterministic
 * embedder instead of the real model: the real one is measured by
 * `npm run eval:search`.
 */
const MENTORING = {
  title: 'Mentoría escolar',
  description: 'Acompaña a estudiantes de primaria con sus tareas.',
  category: 'education',
  skills: ['Paciencia'],
};
const BEACH = {
  title: 'Limpieza de playas',
  description: 'Recogemos residuos en la costa los sábados.',
  category: 'environment',
  skills: ['Trabajo en equipo'],
};
const SOUP_KITCHEN = {
  title: 'Olla común',
  description: 'Preparamos almuerzos para familias del barrio.',
  category: 'food',
  skills: ['Cocina'],
};

describe('Búsqueda semántica de convocatorias (e2e)', () => {
  let manager: Session;
  let volunteer: Session;

  async function setup(t: OpportunityTestApp) {
    await t.reset();
    ({ manager } = await adminAndManager(t));
    await register(t, 'voluntaria@correo.com');
    volunteer = await login(t, 'voluntaria@correo.com');
  }

  async function publish(
    t: OpportunityTestApp,
    overrides: Record<string, unknown>,
  ): Promise<string> {
    const draft = await t
      .http()
      .post('/opportunities')
      .set('Authorization', bearer(manager))
      .send({ ...completeOpportunity(), ...overrides })
      .expect(201);
    await t
      .http()
      .post(`/opportunities/${draft.body.id}/publish`)
      .set('Authorization', bearer(manager))
      .expect(200);
    return draft.body.id as string;
  }

  const titles = async (t: OpportunityTestApp, query: string) => {
    const response = await t
      .http()
      .get(`/opportunities?${query}`)
      .set('Authorization', bearer(volunteer))
      .expect(200);
    return {
      total: response.body.total as number,
      titles: (response.body.items as { title: string }[]).map((i) => i.title),
    };
  };

  describe('con el modelo disponible', () => {
    let t: OpportunityTestApp;
    const embedder = new ConceptEmbedder();

    beforeAll(async () => {
      t = await createOpportunityTestApp({ embedder });
    });

    beforeEach(async () => {
      await setup(t);
      await publish(t, MENTORING);
      await publish(t, BEACH);
      await publish(t, SOUP_KITCHEN);
      await t.app.get(RefreshOpportunityEmbeddings).execute();
    });

    afterAll(async () => {
      await t.app.close();
    });

    it('CA1: "ayudar a niños" encuentra "Mentoría escolar" sin compartir palabras', async () => {
      const result = await titles(t, `q=${encodeURIComponent('ayudar a niños')}`);

      expect(result.titles[0]).toBe('Mentoría escolar');
      expect(result.titles).not.toContain('Limpieza de playas');
      expect(result.total).toBe(result.titles.length);
    });

    it('CA2: una coincidencia exacta de palabras sigue primera', async () => {
      const result = await titles(t, 'q=playas');

      expect(result.titles[0]).toBe('Limpieza de playas');
    });

    it('CA4: los filtros se aplican también a lo que llega por significado', async () => {
      const result = await titles(
        t,
        `q=${encodeURIComponent('ayudar a niños')}&category=environment`,
      );

      expect(result.titles).toEqual([]);
    });

    it('CA4: con "cerca de mí" ordena por distancia lo encontrado por palabras y por significado', async () => {
      await publish(t, {
        title: 'Clases de lectura',
        description: 'Leemos cuentos con niños del barrio.',
        location: {
          districtCode: '080108',
          address: 'Av. Tullumayo 500',
          lat: -13.5245,
          lng: -71.9685,
        },
      });
      await t.app.get(RefreshOpportunityEmbeddings).execute();

      // Mentoría escolar is at the default point (-13.521389, -71.966667).
      const result = await titles(
        t,
        `q=${encodeURIComponent('ayudar a niños')}&near=here&lat=-13.5246&lng=-71.9686&radiusKm=5`,
      );

      expect(result.titles).toEqual(['Clases de lectura', 'Mentoría escolar']);
    });

    it('pagina el resultado fusionado sin duplicados ni huecos, con el total constante', async () => {
      for (let i = 1; i <= 22; i++) {
        await publish(t, { title: `Taller de lectura ${i}`, description: 'Cuentos para la comunidad.' });
      }
      await t.app.get(RefreshOpportunityEmbeddings).execute();

      // 22 by words and by meaning, plus the mentoring, which matches only in meaning.
      const pages = [];
      for (const page of [1, 2, 3, 4]) {
        pages.push(await titles(t, `q=lectura&page=${page}&pageSize=10`));
      }

      expect(pages.map((p) => p.total)).toEqual([23, 23, 23, 23]);
      expect(pages.map((p) => p.titles.length)).toEqual([10, 10, 3, 0]);
      const all = pages.flatMap((p) => p.titles);
      expect(new Set(all).size).toBe(23);
      expect(all).toContain('Mentoría escolar');
    });

    it('CA4: con texto y calendario ordena por fecha de cierre lo encontrado por palabras y por significado', async () => {
      await publish(t, {
        title: 'Clases de lectura',
        description: 'Leemos cuentos con niños del barrio.',
        endDate: daysFromToday(30),
      });
      await t.app.get(RefreshOpportunityEmbeddings).execute();

      // Mentoría escolar closes in 60 days (completeOpportunity).
      const result = await titles(
        t,
        `q=${encodeURIComponent('ayudar a niños')}&deadlineFrom=${daysFromToday(0)}&deadlineTo=${daysFromToday(90)}`,
      );

      expect(result.titles).toEqual(['Clases de lectura', 'Mentoría escolar']);
    });

    it('CA5: una segunda corrida sin cambios no recalcula nada; editar el texto sí', async () => {
      const refresh = t.app.get(RefreshOpportunityEmbeddings);
      expect(await refresh.execute()).toEqual({ embedded: 0, unchanged: 3 });

      const mentoring = await titles(t, 'q=mentoria');
      expect(mentoring.titles).toEqual(['Mentoría escolar']);
      const id = (
        await t
          .http()
          .get('/opportunities?q=mentoria')
          .set('Authorization', bearer(volunteer))
      ).body.items[0].id as string;
      await t
        .http()
        .patch(`/opportunities/${id}`)
        .set('Authorization', bearer(manager))
        .send({ title: 'Mentoría escolar en Wanchaq' })
        .expect(200);

      expect(await refresh.execute()).toEqual({ embedded: 1, unchanged: 2 });
    });
  });

  describe('con el modelo caído', () => {
    let t: OpportunityTestApp;

    beforeAll(async () => {
      t = await createOpportunityTestApp({ embedder: new ConceptEmbedder(false) });
    });

    beforeEach(async () => {
      await setup(t);
      await publish(t, MENTORING);
      await publish(t, BEACH);
    });

    afterAll(async () => {
      await t.app.close();
    });

    it('CA3: busca solo por palabras, sin error', async () => {
      expect((await titles(t, 'q=playas')).titles).toEqual(['Limpieza de playas']);
      expect(await titles(t, `q=${encodeURIComponent('ayudar a niños')}`)).toEqual({
        total: 0,
        titles: [],
      });
    });
  });

  describe('con la consulta semántica rechazada por la base de datos', () => {
    let t: OpportunityTestApp;

    beforeAll(async () => {
      t = await createOpportunityTestApp({ embedder: new WrongDimensionEmbedder() });
    });

    beforeEach(async () => {
      await setup(t);
      const id = await publish(t, BEACH);
      // A stored 384-dimension vector: comparing it with the 3-dimension query fails.
      await t.app.get(DataSource).query(
        `INSERT INTO opportunity_embeddings (opportunity_id, embedding, content_hash, model_version, embedded_at)
         VALUES ($1, $2::vector, repeat('0', 64), 'concepts-v1', now())`,
        [id, `[${Array.from({ length: 384 }, (_, i) => (i === 0 ? 1 : 0)).join(',')}]`],
      );
    });

    afterAll(async () => {
      await t.app.close();
    });

    it('CA3: vuelve a buscar solo por palabras en vez de responder 500', async () => {
      const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      expect((await titles(t, 'q=playas')).titles).toEqual(['Limpieza de playas']);
      expect(errors).toHaveBeenCalledWith(expect.stringContaining('Semantic search failed'));
      errors.mockRestore();
    });
  });
});
