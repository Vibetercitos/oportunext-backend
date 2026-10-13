import { ValidationError } from '../../../shared/domain/application-error.js';
import { OpportunityNotEditableError } from './errors.js';
import { limaDate, Opportunity, type OpportunityInput } from './opportunity.js';

const now = new Date('2026-10-12T15:00:00Z');

const complete: OpportunityInput = {
  title: 'Apoyo escolar en Wanchaq',
  description: 'Reforzamiento de matemática para primaria.',
  requirements: 'Mayor de 18 años.',
  category: 'education',
  skills: ['Matemática', 'Paciencia'],
  modality: 'in_person',
  schedule: 'Sábados de 9:00 a 12:00',
  timeSlots: ['weekends'],
  startDate: '2026-11-01',
  endDate: '2026-12-15',
  slots: 10,
  location: {
    districtCode: '080108',
    address: 'Av. Tullumayo 123',
    lat: -13.5214,
    lng: -71.9667,
  },
};

function draft(input: OpportunityInput = { title: 'Solo título' }) {
  return Opportunity.createDraft({
    id: 'opp-1',
    organizationId: 'org-1',
    createdBy: 'user-1',
    input,
    now,
  });
}

function fieldsOf(action: () => void): string[] {
  try {
    action();
  } catch (error) {
    if (error instanceof ValidationError) {
      return (error.fields ?? []).map(({ field }) => field);
    }
    throw error;
  }
  return [];
}

function published(input: OpportunityInput = complete) {
  const opportunity = draft(input);
  opportunity.publish(now);
  return opportunity;
}

describe('Opportunity', () => {
  describe('borrador', () => {
    it('Guardar un borrador incompleto: solo con título', () => {
      const opportunity = draft();
      expect(opportunity.statusAt(now)).toBe('draft');
      expect(opportunity.toProps()).toMatchObject({
        organizationId: 'org-1',
        title: 'Solo título',
        description: null,
        skills: [],
        location: null,
        publishedAt: null,
      });
    });

    it('exige el título y respeta los límites de longitud', () => {
      expect(fieldsOf(() => draft({ title: '   ' }))).toEqual(['title']);
      expect(fieldsOf(() => draft({ title: 'x'.repeat(121) }))).toEqual([
        'title',
      ]);
      expect(
        fieldsOf(() => draft({ title: 'T', description: 'x'.repeat(5001) })),
      ).toEqual(['description']);
    });

    it('Categoría fuera de la lista', () => {
      expect(fieldsOf(() => draft({ title: 'T', category: 'sports' }))).toEqual(
        ['category'],
      );
    });

    it('limpia las habilidades repetidas y limita su cantidad', () => {
      const opportunity = draft({
        title: 'T',
        skills: [' Paciencia ', 'paciencia', '', 'Inglés'],
      });
      expect(opportunity.toProps().skills).toEqual(['Paciencia', 'Inglés']);
      const many = Array.from({ length: 16 }, (_, i) => `Habilidad ${i}`);
      expect(fieldsOf(() => draft({ title: 'T', skills: many }))).toEqual([
        'skills',
      ]);
    });

    it('acepta cupos de 1 a 1000 enteros', () => {
      expect(fieldsOf(() => draft({ title: 'T', slots: 0 }))).toEqual([
        'slots',
      ]);
      expect(fieldsOf(() => draft({ title: 'T', slots: 2.5 }))).toEqual([
        'slots',
      ]);
      expect(draft({ title: 'T', slots: 1000 }).toProps().slots).toBe(1000);
    });

    it('rechaza fechas que no existen', () => {
      expect(
        fieldsOf(() => draft({ title: 'T', startDate: '2026-02-30' })),
      ).toEqual(['startDate']);
    });

    it('Coordenadas fuera del Perú', () => {
      expect(
        fieldsOf(() =>
          draft({ title: 'T', location: { lat: -34.6, lng: -58.4 } }),
        ),
      ).toEqual(['location.coordinates']);
    });

    it('guarda una ubicación parcial en el borrador', () => {
      const opportunity = draft({
        title: 'T',
        location: { districtCode: '080108' },
      });
      expect(opportunity.location).toEqual({
        districtCode: '080108',
        address: null,
        lat: null,
        lng: null,
      });
    });

    it('Convocatoria virtual sin ubicación: descarta la ubicación', () => {
      const opportunity = draft({ ...complete, modality: 'remote' });
      expect(opportunity.location).toBeNull();
    });
  });

  describe('publicación', () => {
    it('Publicación exitosa: registra la fecha de publicación', () => {
      const opportunity = published();
      expect(opportunity.statusAt(now)).toBe('published');
      expect(opportunity.toProps().publishedAt).toEqual(now);
      expect(opportunity.acceptsApplicationsAt(now)).toBe(true);
    });

    it('Datos obligatorios incompletos: lista todos los campos que faltan', () => {
      const opportunity = draft({ title: 'T', modality: 'hybrid' });
      expect(fieldsOf(() => opportunity.publish(now))).toEqual([
        'description',
        'requirements',
        'category',
        'skills',
        'schedule',
        'timeSlots',
        'startDate',
        'endDate',
        'slots',
        'location.districtCode',
        'location.address',
        'location.coordinates',
      ]);
      expect(opportunity.statusAt(now)).toBe('draft');
    });

    it('Sin franja horaria: no se publica', () => {
      const opportunity = draft({ ...complete, timeSlots: [] });
      expect(fieldsOf(() => opportunity.publish(now))).toEqual(['timeSlots']);
    });

    it('guarda las franjas sin repetir y en orden, y rechaza las desconocidas', () => {
      expect(
        draft({
          title: 'T',
          timeSlots: ['weekends', 'weekday_mornings', 'weekends'],
        }).toProps().timeSlots,
      ).toEqual(['weekday_mornings', 'weekends']);
      expect(
        fieldsOf(() => draft({ title: 'T', timeSlots: ['flexible'] })),
      ).toEqual(['timeSlots.0']);
    });

    it('una convocatoria virtual se publica sin ubicación', () => {
      const opportunity = published({ ...complete, modality: 'remote' });
      expect(opportunity.statusAt(now)).toBe('published');
    });

    it('Fechas o cupos inválidos: cierre antes del inicio', () => {
      const opportunity = draft({
        ...complete,
        startDate: '2026-12-01',
        endDate: '2026-11-01',
      });
      expect(fieldsOf(() => opportunity.publish(now))).toEqual(['endDate']);
    });

    it('Fechas o cupos inválidos: cierre que ya pasó en Lima', () => {
      const opportunity = draft({
        ...complete,
        startDate: '2026-10-01',
        endDate: '2026-10-11',
      });
      expect(fieldsOf(() => opportunity.publish(now))).toEqual(['endDate']);
    });

    it('publicar de nuevo no cambia la fecha de publicación', () => {
      const opportunity = published();
      opportunity.publish(new Date('2026-10-13T15:00:00Z'));
      expect(opportunity.toProps().publishedAt).toEqual(now);
    });
  });

  describe('edición', () => {
    it('Gestor edita su propia convocatoria publicada: se revalida', () => {
      const opportunity = published();
      opportunity.update({ slots: 20 }, now);
      expect(opportunity.toProps().slots).toBe(20);
      expect(
        fieldsOf(() => opportunity.update({ description: null }, now)),
      ).toEqual(['description']);
      expect(opportunity.toProps().description).toBe(complete.description);
    });

    it('un borrador se edita sin exigir los datos de publicación', () => {
      const opportunity = draft();
      opportunity.update({ category: 'health', title: 'Nuevo título' }, now);
      expect(opportunity.toProps()).toMatchObject({
        category: 'health',
        title: 'Nuevo título',
      });
    });

    it('reconoce a la organización dueña', () => {
      expect(draft().isOwnedBy('org-1')).toBe(true);
      expect(draft().isOwnedBy('org-2')).toBe(false);
      expect(draft().isOwnedBy(null)).toBe(false);
    });
  });

  describe('vencimiento', () => {
    const lastDay = new Date('2026-12-16T04:59:00Z'); // 23:59 del 15 en Lima
    const nextDay = new Date('2026-12-16T05:00:00Z'); // 00:00 del 16 en Lima

    it('calcula la fecha en la zona horaria de Lima', () => {
      expect(limaDate(lastDay)).toBe('2026-12-15');
      expect(limaDate(nextDay)).toBe('2026-12-16');
    });

    it('Convocatoria vencida: pasa a closed después de la fecha de cierre', () => {
      const opportunity = published();
      expect(opportunity.statusAt(lastDay)).toBe('published');
      expect(opportunity.statusAt(nextDay)).toBe('closed');
      expect(opportunity.acceptsApplicationsAt(nextDay)).toBe(false);
    });

    it('Convocatoria cerrada o dada de baja: no se puede editar', () => {
      const opportunity = published();
      expect(() => opportunity.update({ slots: 5 }, nextDay)).toThrow(
        OpportunityNotEditableError,
      );
      expect(() =>
        opportunity.addImage(
          { id: 'img', kind: 'cover', publicId: 'p' },
          nextDay,
        ),
      ).toThrow(OpportunityNotEditableError);
    });
  });

  describe('imágenes', () => {
    it('Agregar la imagen principal: reemplaza la anterior', () => {
      const opportunity = draft();
      expect(
        opportunity.addImage({ id: 'a', kind: 'cover', publicId: 'p/a' }, now),
      ).toBeNull();
      const replaced = opportunity.addImage(
        { id: 'b', kind: 'cover', publicId: 'p/b' },
        now,
      );
      expect(replaced?.id).toBe('a');
      expect(opportunity.images.map((image) => image.id)).toEqual(['b']);
    });

    it('Galería llena: rechaza la séptima imagen', () => {
      const opportunity = draft();
      for (let i = 0; i < 6; i++) {
        opportunity.addImage(
          { id: `g${i}`, kind: 'gallery', publicId: `p/${i}` },
          now,
        );
      }
      expect(
        fieldsOf(() => opportunity.assertCanAddImage('gallery', now)),
      ).toEqual(['gallery']);
      expect(() => opportunity.assertCanAddImage('cover', now)).not.toThrow();
    });

    it('quita una imagen y reordena la galería', () => {
      const opportunity = draft();
      for (let i = 0; i < 3; i++) {
        opportunity.addImage(
          { id: `g${i}`, kind: 'gallery', publicId: `p/${i}` },
          now,
        );
      }
      expect(opportunity.removeImage('g0', now).publicId).toBe('p/0');
      expect(
        opportunity.images.map(({ id, position }) => [id, position]),
      ).toEqual([
        ['g1', 0],
        ['g2', 1],
      ]);
      expect(() => opportunity.removeImage('g0', now)).toThrow(
        'Image not found',
      );
    });
  });

  describe('baja', () => {
    it('Convocatoria dada de baja: guarda motivo, origen y fecha', () => {
      const opportunity = published();
      opportunity.remove(
        { reason: 'Denuncia confirmada', origin: 'report', actorId: 'admin-1' },
        now,
      );
      expect(opportunity.statusAt(now)).toBe('removed');
      expect(opportunity.toProps().removal).toEqual({
        reason: 'Denuncia confirmada',
        origin: 'report',
        removedBy: 'admin-1',
        removedAt: now,
      });
      expect(() => opportunity.update({ slots: 3 }, now)).toThrow(
        OpportunityNotEditableError,
      );
    });

    it('Baja de una convocatoria que no está publicada', () => {
      const params = { reason: 'Motivo', origin: 'admin', actorId: 'admin-1' };
      expect(() => draft().remove(params, now)).toThrow(
        OpportunityNotEditableError,
      );
      const closed = published();
      expect(() =>
        closed.remove(params, new Date('2026-12-20T15:00:00Z')),
      ).toThrow(OpportunityNotEditableError);
    });

    it('exige un motivo y un origen válido', () => {
      expect(
        fieldsOf(() =>
          published().remove(
            { reason: ' ', origin: 'admin', actorId: 'a' },
            now,
          ),
        ),
      ).toEqual(['reason']);
      expect(
        fieldsOf(() =>
          published().remove(
            { reason: 'M', origin: 'user', actorId: 'a' },
            now,
          ),
        ),
      ).toEqual(['origin']);
    });
  });
});
