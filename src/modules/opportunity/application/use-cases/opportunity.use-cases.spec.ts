import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/application-error.js';
import { OpportunityNotEditableError } from '../../domain/errors.js';
import {
  ADMIN,
  COMPLETE_INPUT,
  createOpportunityHarness,
  MANAGER,
  OTHER_MANAGER,
  type OpportunityHarness,
  publishedOpportunity,
} from '../testing/opportunity-harness.js';

async function fieldsOf(action: Promise<unknown>): Promise<string[]> {
  const error = await action.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ValidationError);
  return ((error as ValidationError).fields ?? []).map(({ field }) => field);
}

describe('Casos de uso de convocatorias', () => {
  let h: OpportunityHarness;

  beforeEach(() => {
    h = createOpportunityHarness();
  });

  describe('crear borrador y editar', () => {
    it('Guardar un borrador incompleto', async () => {
      const draft = await h.create.execute(MANAGER, {
        title: 'Limpieza de playa',
      });
      expect(draft).toMatchObject({
        status: 'draft',
        title: 'Limpieza de playa',
        organization: { id: 'org-1', name: 'Techo Perú' },
        location: null,
        coverImage: null,
        gallery: [],
        removal: null,
        publishedAt: null,
      });
    });

    it('un gestor sin organización no puede crear', async () => {
      await expect(
        h.create.execute({ ...MANAGER, orgId: null }, { title: 'T' }),
      ).rejects.toThrow(ForbiddenError);
    });

    it('Gestor edita su propia convocatoria', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      const edited = await h.update.execute(MANAGER, draft.id, {
        category: 'environment',
        location: { districtCode: '080108', address: 'Plaza de Armas' },
      });
      expect(edited).toMatchObject({
        category: 'environment',
        location: {
          districtCode: '080108',
          district: 'Wanchaq',
          province: 'Cusco',
          department: 'Cusco',
          address: 'Plaza de Armas',
          lat: null,
          lng: null,
        },
      });
    });

    it('Gestor intenta editar una convocatoria de otra organización', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      await expect(
        h.update.execute(OTHER_MANAGER, draft.id, { title: 'Mía' }),
      ).rejects.toThrow(ForbiddenError);
      await expect(h.publish.execute(OTHER_MANAGER, draft.id)).rejects.toThrow(
        ForbiddenError,
      );
      await expect(h.getOwn.execute(OTHER_MANAGER, draft.id)).rejects.toThrow(
        ForbiddenError,
      );
    });

    it('Convocatoria inexistente', async () => {
      await expect(
        h.update.execute(MANAGER, crypto.randomUUID(), { title: 'T' }),
      ).rejects.toThrow(NotFoundError);
    });

    it('Convocatoria cerrada o dada de baja', async () => {
      const closed = await publishedOpportunity(h);
      h.clock.set('2026-12-16T15:00:00Z');
      await expect(
        h.update.execute(MANAGER, closed.id, { slots: 3 }),
      ).rejects.toThrow(OpportunityNotEditableError);

      h.clock.set('2026-10-12T15:00:00Z');
      const removed = await publishedOpportunity(h);
      await h.removal.remove(removed.id, {
        reason: 'Contenido engañoso',
        origin: 'admin',
        actorId: ADMIN.userId,
      });
      await expect(
        h.update.execute(MANAGER, removed.id, { slots: 3 }),
      ).rejects.toThrow(OpportunityNotEditableError);
    });
  });

  describe('publicar', () => {
    it('Publicación exitosa', async () => {
      const opportunity = await publishedOpportunity(h);
      expect(opportunity).toMatchObject({
        status: 'published',
        publishedAt: h.clock.now(),
        location: { district: 'Wanchaq', lat: -13.5214, lng: -71.9667 },
      });
    });

    it('Datos obligatorios incompletos', async () => {
      const draft = await h.create.execute(MANAGER, {
        title: 'T',
        modality: 'remote',
      });
      expect(await fieldsOf(h.publish.execute(MANAGER, draft.id))).toEqual([
        'description',
        'requirements',
        'category',
        'skills',
        'schedule',
        'timeSlots',
        'startDate',
        'endDate',
        'slots',
      ]);
      expect((await h.getOwn.execute(MANAGER, draft.id)).status).toBe('draft');
    });

    it('Fechas o cupos inválidos', async () => {
      const draft = await h.create.execute(MANAGER, {
        ...COMPLETE_INPUT,
        endDate: '2026-10-30',
      });
      expect(await fieldsOf(h.publish.execute(MANAGER, draft.id))).toEqual([
        'endDate',
      ]);
      expect(
        await fieldsOf(
          h.create.execute(MANAGER, { ...COMPLETE_INPUT, slots: 0 }),
        ),
      ).toEqual(['slots']);
    });

    it('Categoría fuera de la lista', async () => {
      expect(
        await fieldsOf(
          h.create.execute(MANAGER, {
            ...COMPLETE_INPUT,
            category: 'deportes',
          }),
        ),
      ).toEqual(['category']);
    });

    it('Convocatoria virtual sin ubicación', async () => {
      const opportunity = await publishedOpportunity(h, {
        ...COMPLETE_INPUT,
        modality: 'remote',
      });
      expect(opportunity).toMatchObject({
        status: 'published',
        location: null,
      });
    });

    it('Coordenadas fuera del Perú', async () => {
      expect(
        await fieldsOf(
          h.create.execute(MANAGER, {
            ...COMPLETE_INPUT,
            location: { ...COMPLETE_INPUT.location, lat: 40.4, lng: -3.7 },
          }),
        ),
      ).toEqual(['location.coordinates']);
    });

    it('Distrito inexistente', async () => {
      expect(
        await fieldsOf(
          h.create.execute(MANAGER, {
            ...COMPLETE_INPUT,
            location: { ...COMPLETE_INPUT.location, districtCode: '999999' },
          }),
        ),
      ).toEqual(['location.districtCode']);
      expect(h.repository.rows.size).toBe(0);
    });
  });

  describe('geocodificar', () => {
    it('Dirección encontrada', async () => {
      h.geocoder.result = { lat: -13.52, lng: -71.97 };
      const result = await h.geocode.execute({
        address: ' Av. Tullumayo 123 ',
        districtCode: '080108',
      });
      expect(result).toEqual({ location: { lat: -13.52, lng: -71.97 } });
      expect(h.geocoder.queries).toEqual([
        {
          address: 'Av. Tullumayo 123',
          district: 'Wanchaq',
          province: 'Cusco',
          department: 'Cusco',
        },
      ]);
    });

    it('Dirección no encontrada', async () => {
      h.geocoder.result = null;
      expect(
        await h.geocode.execute({ address: 'Calle X', districtCode: '080108' }),
      ).toEqual({ location: null });
    });

    it('descarta un resultado fuera del Perú y un distrito inexistente', async () => {
      h.geocoder.result = { lat: 40.4, lng: -3.7 };
      expect(
        await h.geocode.execute({
          address: 'Gran Vía',
          districtCode: '080108',
        }),
      ).toEqual({ location: null });
      expect(
        await fieldsOf(
          h.geocode.execute({ address: 'X', districtCode: '999999' }),
        ),
      ).toEqual(['districtCode']);
    });
  });

  describe('imágenes', () => {
    it('Agregar la imagen principal', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      const signed = await h.requestImageUpload.execute(
        MANAGER,
        draft.id,
        'cover',
      );
      expect(signed.uploadUrl).toBeDefined();

      h.storage.upload(draft.id, 'opp/a');
      const first = await h.confirmImage.execute(MANAGER, draft.id, {
        kind: 'cover',
        publicId: 'opp/a',
      });
      expect(first.coverImage).toEqual({
        id: expect.any(String),
        url: 'https://images.test/opp/a',
      });

      h.storage.upload(draft.id, 'opp/b');
      const second = await h.confirmImage.execute(MANAGER, draft.id, {
        kind: 'cover',
        publicId: 'opp/b',
      });
      expect(second.coverImage?.url).toBe('https://images.test/opp/b');
      expect(h.storage.deleted).toEqual(['opp/a']);
    });

    it('Imagen no permitida', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      h.storage.upload(draft.id, 'opp/gif', 'gif');
      h.storage.upload(draft.id, 'opp/big', 'jpg', 6 * 1024 * 1024);
      h.storage.upload('other-opportunity', 'opp/foreign');

      for (const publicId of [
        'opp/gif',
        'opp/big',
        'opp/foreign',
        'opp/none',
      ]) {
        expect(
          await fieldsOf(
            h.confirmImage.execute(MANAGER, draft.id, {
              kind: 'cover',
              publicId,
            }),
          ),
        ).toEqual(['publicId']);
      }
      expect(h.storage.deleted).toEqual(['opp/gif', 'opp/big']);
      expect((await h.getOwn.execute(MANAGER, draft.id)).coverImage).toBeNull();
    });

    it('Galería llena', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      for (let i = 0; i < 6; i++) {
        h.storage.upload(draft.id, `opp/${i}`);
        await h.confirmImage.execute(MANAGER, draft.id, {
          kind: 'gallery',
          publicId: `opp/${i}`,
        });
      }
      expect(
        await fieldsOf(
          h.requestImageUpload.execute(MANAGER, draft.id, 'gallery'),
        ),
      ).toEqual(['gallery']);
    });

    it('quita una imagen y borra su archivo', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      h.storage.upload(draft.id, 'opp/g');
      const withImage = await h.confirmImage.execute(MANAGER, draft.id, {
        kind: 'gallery',
        publicId: 'opp/g',
      });
      const without = await h.removeImage.execute(
        MANAGER,
        draft.id,
        withImage.gallery[0].id,
      );
      expect(without.gallery).toEqual([]);
      expect(h.storage.deleted).toEqual(['opp/g']);
    });

    it('otro gestor no puede cambiar las imágenes', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      await expect(
        h.requestImageUpload.execute(OTHER_MANAGER, draft.id, 'cover'),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('listados, vencimiento y baja', () => {
    it('Ver mis convocatorias', async () => {
      await h.create.execute(MANAGER, { title: 'Antigua' });
      h.clock.set('2026-10-12T16:00:00Z');
      await publishedOpportunity(h);
      await h.create.execute(OTHER_MANAGER, { title: 'De otra organización' });

      const page = await h.listOwn.execute(MANAGER, { page: 1, pageSize: 20 });
      expect(page.total).toBe(2);
      expect(page.items.map((item) => [item.title, item.status])).toEqual([
        ['Apoyo escolar en Wanchaq', 'published'],
        ['Antigua', 'draft'],
      ]);

      const drafts = await h.listOwn.execute(MANAGER, {
        status: 'draft',
        page: 1,
        pageSize: 20,
      });
      expect(drafts.items.map((item) => item.title)).toEqual(['Antigua']);
    });

    it('Convocatoria vencida', async () => {
      const opportunity = await publishedOpportunity(h);
      h.clock.set('2026-12-16T05:00:00Z');
      const closed = await h.listOwn.execute(MANAGER, {
        status: 'closed',
        page: 1,
        pageSize: 20,
      });
      expect(closed.items.map((item) => [item.id, item.status])).toEqual([
        [opportunity.id, 'closed'],
      ]);
      expect(
        await h.directory.findForApplication(opportunity.id),
      ).toMatchObject({
        status: 'closed',
        acceptsApplications: false,
      });
    });

    it('Convocatoria dada de baja', async () => {
      const opportunity = await publishedOpportunity(h);
      await h.removal.remove(opportunity.id, {
        reason: 'Denuncia confirmada: pide pagos',
        origin: 'report',
        actorId: ADMIN.userId,
      });
      const [item] = (
        await h.listOwn.execute(MANAGER, { page: 1, pageSize: 20 })
      ).items;
      expect(item).toMatchObject({
        status: 'removed',
        removal: {
          reason: 'Denuncia confirmada: pide pagos',
          origin: 'report',
          removedAt: h.clock.now(),
        },
      });
    });

    it('Baja de una convocatoria que no está publicada', async () => {
      const draft = await h.create.execute(MANAGER, { title: 'T' });
      await expect(
        h.removal.remove(draft.id, {
          reason: 'Motivo',
          origin: 'admin',
          actorId: ADMIN.userId,
        }),
      ).rejects.toThrow(OpportunityNotEditableError);
      await expect(
        h.removal.remove(crypto.randomUUID(), {
          reason: 'Motivo',
          origin: 'admin',
          actorId: ADMIN.userId,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('el administrador ve las convocatorias de todas las organizaciones', async () => {
      await publishedOpportunity(h);
      await h.create.execute(OTHER_MANAGER, { title: 'De otra organización' });
      const page = await h.listAll.execute({ page: 1, pageSize: 20 });
      expect(page.total).toBe(2);
      const published = await h.listAll.execute({
        status: 'published',
        page: 1,
        pageSize: 20,
      });
      expect(published.items.map((item) => item.organization.name)).toEqual([
        'Techo Perú',
      ]);
    });

    it('OpportunityPort expone si acepta postulaciones', async () => {
      const opportunity = await publishedOpportunity(h);
      expect(await h.directory.findForApplication(opportunity.id)).toEqual({
        id: opportunity.id,
        organizationId: 'org-1',
        title: 'Apoyo escolar en Wanchaq',
        status: 'published',
        acceptsApplications: true,
      });
      expect(
        await h.directory.findForApplication(crypto.randomUUID()),
      ).toBeNull();
    });
  });
});
