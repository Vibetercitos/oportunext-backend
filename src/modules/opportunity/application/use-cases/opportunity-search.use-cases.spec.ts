import { vi } from 'vitest';
import type { Page } from '../../../../shared/application/pagination.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/application-error.js';
import { ProfileLocationMissingError } from '../../domain/errors.js';
import {
  QUERY_EMBEDDING_TIMEOUT_MS,
  SEMANTIC_MIN_SIMILARITY,
} from '../../domain/semantic-search.js';
import {
  type GeoPoint,
  type OpportunityDetailRecord,
  OpportunitySearchPort,
  type OpportunitySummaryRecord,
  type SearchCriteria,
} from '../ports/opportunity-search.port.js';
import {
  VolunteerLocationPort,
  type VolunteerDistrictNames,
} from '../ports/volunteer-location.port.js';
import {
  FakeEmbedder,
  FakeImageStorage,
  FakeLocations,
  FixedClock,
  WANCHAQ,
} from '../testing/in-memory-adapters.js';
import {
  GetOpportunityDetail,
  ReferenceResolver,
  SearchOpportunities,
} from './opportunity-search.use-cases.js';

const VOLUNTEER: Actor = {
  userId: 'volunteer-1',
  role: 'volunteer',
  orgId: null,
};

const SUMMARY: OpportunitySummaryRecord = {
  id: 'opp-1',
  title: 'Apoyo escolar',
  category: 'education',
  modality: 'in_person',
  timeSlots: ['weekends'],
  schedule: 'Sábados',
  startDate: '2026-11-01',
  endDate: '2026-12-15',
  slots: 10,
  skills: ['Paciencia'],
  organization: { id: 'org-1', name: 'Techo Perú' },
  origin: 'native',
  type: 'volunteering',
  institutionName: null,
  officialUrl: null,
  funding: null,
  destinationCountry: null,
  studyLevels: [],
  eligibility: null,
  deadlineEstimated: false,
  fields: [],
  place: { district: 'Wanchaq', province: 'Cusco', department: 'Cusco' },
  point: { lat: -13.52, lng: -71.97 },
  coverPublicId: 'opp/cover',
  distanceKm: null,
  publishedAt: new Date('2026-10-10T00:00:00Z'),
};

class RecordingSearch extends OpportunitySearchPort {
  criteria: SearchCriteria | null = null;
  detailFrom: GeoPoint | null | undefined;
  detail: OpportunityDetailRecord | null = {
    ...SUMMARY,
    description: 'Lectura',
    requirements: 'Mayor de edad',
    address: 'Av. Tullumayo 123',
    galleryPublicIds: ['opp/g0'],
  };

  async search(
    criteria: SearchCriteria,
  ): Promise<Page<OpportunitySummaryRecord>> {
    this.criteria = criteria;
    return {
      items: [SUMMARY],
      total: 1,
      page: criteria.page,
      pageSize: criteria.pageSize,
    };
  }

  async findVisible(_id: string, _today: string, from: GeoPoint | null) {
    this.detailFrom = from;
    return this.detail;
  }

  async visibleOfOrganization() {
    return [SUMMARY];
  }
}

class Profiles extends VolunteerLocationPort {
  names: VolunteerDistrictNames | null = null;

  async districtOf() {
    return this.names;
  }
}

function setup(embeddings = new FakeEmbedder()) {
  const search = new RecordingSearch();
  const profiles = new Profiles();
  const references = new ReferenceResolver(profiles, new FakeLocations());
  const storage = new FakeImageStorage();
  const clock = new FixedClock(new Date('2026-10-12T15:00:00Z'));
  return {
    search,
    profiles,
    embeddings,
    searchOpportunities: new SearchOpportunities(
      search,
      references,
      storage,
      clock,
      embeddings,
    ),
    getDetail: new GetOpportunityDetail(search, references, storage, clock),
  };
}

describe('Búsqueda de convocatorias', () => {
  it('Búsqueda sin filtros: solo visibles al día de hoy en Lima, sin punto de referencia', async () => {
    const { search, searchOpportunities } = setup();
    const result = await searchOpportunities.execute(VOLUNTEER, {
      page: 1,
      pageSize: 20,
    });

    expect(search.criteria).toEqual({
      text: null,
      categories: [],
      types: [],
      fields: [],
      modalities: [],
      timeSlots: [],
      from: null,
      to: null,
      deadline: null,
      area: null,
      includeRemote: false,
      near: null,
      today: '2026-10-12',
      page: 1,
      pageSize: 20,
    });
    expect(result.reference).toBeNull();
    expect(result.items[0]).not.toHaveProperty('coverPublicId');
    expect(result.items[0].coverImage).toEqual({
      url: 'https://images.test/opp/cover',
    });
  });

  it('usa el área más específica y combina los filtros', async () => {
    const { search, searchOpportunities } = setup();
    await searchOpportunities.execute(VOLUNTEER, {
      q: '  lectura ',
      category: ['education', 'culture'],
      modality: ['in_person'],
      timeSlot: ['weekends'],
      department: '08',
      province: '0801',
      includeRemote: true,
      page: 2,
      pageSize: 10,
    });

    expect(search.criteria).toMatchObject({
      text: 'lectura',
      categories: ['education', 'culture'],
      timeSlots: ['weekends'],
      area: { level: 'province', code: '0801' },
      includeRemote: true,
      page: 2,
    });
  });

  it('Con permiso de ubicación del navegador: mide desde ese punto con el radio elegido', async () => {
    const { search, searchOpportunities } = setup();
    const result = await searchOpportunities.execute(VOLUNTEER, {
      near: 'here',
      lat: -12.12,
      lng: -77.03,
      radiusKm: 25,
      page: 1,
      pageSize: 20,
    });

    expect(search.criteria?.near).toEqual({
      point: { lat: -12.12, lng: -77.03, source: 'browser', place: null },
      radiusKm: 25,
    });
    expect(result.reference).toEqual({
      lat: -12.12,
      lng: -77.03,
      source: 'browser',
      place: null,
    });
  });

  it('Sin permiso de ubicación del navegador: usa el punto central del distrito del perfil', async () => {
    const { search, profiles, searchOpportunities } = setup();
    profiles.names = {
      department: 'Cusco',
      province: 'Cusco',
      district: 'Wánchaq',
    };

    const result = await searchOpportunities.execute(VOLUNTEER, {
      near: 'profile',
      page: 1,
      pageSize: 20,
    });

    expect(search.criteria?.near?.radiusKm).toBe(10);
    expect(result.reference).toEqual({
      lat: WANCHAQ.referencePoint!.lat,
      lng: WANCHAQ.referencePoint!.lng,
      source: 'profile',
      place: 'Wanchaq, Cusco',
    });
  });

  it('Perfil sin distrito: PROFILE_LOCATION_MISSING', async () => {
    const { profiles, searchOpportunities } = setup();
    await expect(
      searchOpportunities.execute(VOLUNTEER, {
        near: 'profile',
        page: 1,
        pageSize: 20,
      }),
    ).rejects.toThrow(ProfileLocationMissingError);

    profiles.names = {
      department: 'Cusco',
      province: 'Cusco',
      district: 'Inventado',
    };
    await expect(
      searchOpportunities.execute(VOLUNTEER, {
        near: 'profile',
        page: 1,
        pageSize: 20,
      }),
    ).rejects.toThrow(ProfileLocationMissingError);
  });

  it('Visitante anónimo: busca sin sesión, pero near=profile no tiene distrito', async () => {
    const { searchOpportunities } = setup();
    const result = await searchOpportunities.execute(null, {
      page: 1,
      pageSize: 20,
    });
    expect(result.reference).toBeNull();
    await expect(
      searchOpportunities.execute(null, {
        near: 'profile',
        page: 1,
        pageSize: 20,
      }),
    ).rejects.toThrow(ProfileLocationMissingError);
  });

  it('el radio solo acepta 5, 10, 25 o 50 km, y near=here exige coordenadas', async () => {
    const { searchOpportunities } = setup();
    await expect(
      searchOpportunities.execute(VOLUNTEER, {
        near: 'here',
        lat: -12,
        lng: -77,
        radiusKm: 15,
        page: 1,
        pageSize: 20,
      }),
    ).rejects.toThrow(ValidationError);
    await expect(
      searchOpportunities.execute(VOLUNTEER, {
        near: 'here',
        page: 1,
        pageSize: 20,
      }),
    ).rejects.toThrow(ValidationError);
  });
});

describe('Búsqueda por significado', () => {
  it('con texto, envía el vector de la consulta con el prefijo de E5', async () => {
    const { search, embeddings, searchOpportunities } = setup();
    await searchOpportunities.execute(VOLUNTEER, {
      q: ' ayudar a niños ',
      page: 1,
      pageSize: 20,
    });

    expect(embeddings.texts).toEqual([['query: ayudar a niños']]);
    expect(search.criteria?.semantic).toEqual({
      vector: [1, 0, 0],
      modelVersion: 'fake-v1',
      candidates: 30,
      minSimilarity: SEMANTIC_MIN_SIMILARITY,
    });
  });

  it('sin texto no usa el modelo', async () => {
    const { search, embeddings, searchOpportunities } = setup();
    await searchOpportunities.execute(VOLUNTEER, { page: 1, pageSize: 20 });

    expect(embeddings.texts).toEqual([]);
    expect(search.criteria?.semantic).toBeUndefined();
  });

  it('Modelo no disponible: busca solo por palabras, sin error', async () => {
    const { search, searchOpportunities } = setup(
      new FakeEmbedder(() => Promise.reject(new Error('model failed'))),
    );
    const result = await searchOpportunities.execute(VOLUNTEER, {
      q: 'lectura',
      page: 1,
      pageSize: 20,
    });

    expect(result.total).toBe(1);
    expect(search.criteria?.text).toBe('lectura');
    expect(search.criteria?.semantic).toBeUndefined();
  });

  it('Modelo lento: no espera más del límite y busca solo por palabras', async () => {
    vi.useFakeTimers();
    try {
      const { search, searchOpportunities } = setup(
        new FakeEmbedder(() => new Promise(() => undefined)),
      );
      const pending = searchOpportunities.execute(VOLUNTEER, {
        q: 'lectura',
        page: 1,
        pageSize: 20,
      });
      await vi.advanceTimersByTimeAsync(QUERY_EMBEDDING_TIMEOUT_MS);
      await pending;

      expect(search.criteria?.semantic).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Calendario de cierres', () => {
  it('filtra por la fecha de cierre dentro del rango pedido', async () => {
    const { search, searchOpportunities } = setup();
    await searchOpportunities.execute(null, {
      type: ['scholarship'],
      deadlineFrom: '2026-12-01',
      deadlineTo: '2026-12-31',
      page: 1,
      pageSize: 50,
    });
    expect(search.criteria).toMatchObject({
      types: ['scholarship'],
      deadline: { from: '2026-12-01', to: '2026-12-31' },
    });
  });

  it('exige las dos fechas y un rango en orden', async () => {
    const { searchOpportunities } = setup();
    await expect(
      searchOpportunities.execute(null, { deadlineFrom: '2026-12-01', page: 1, pageSize: 20 }),
    ).rejects.toThrow(ValidationError);
    await expect(
      searchOpportunities.execute(null, {
        deadlineFrom: '2026-12-31',
        deadlineTo: '2026-12-01',
        page: 1,
        pageSize: 20,
      }),
    ).rejects.toThrow(ValidationError);
  });
});

describe('Detalle de una convocatoria', () => {
  it('Ver el detalle: datos públicos con las URLs de las imágenes', async () => {
    const { getDetail } = setup();
    const detail = await getDetail.execute(VOLUNTEER, 'opp-1', {});

    expect(detail).toMatchObject({
      id: 'opp-1',
      description: 'Lectura',
      address: 'Av. Tullumayo 123',
      coverImage: { url: 'https://images.test/opp/cover' },
      gallery: [{ url: 'https://images.test/opp/g0' }],
    });
    expect(detail).not.toHaveProperty('galleryPublicIds');
  });

  it('un perfil sin distrito solo deja el detalle sin distancia', async () => {
    const { search, getDetail } = setup();
    await getDetail.execute(VOLUNTEER, 'opp-1', { near: 'profile' });
    expect(search.detailFrom).toBeNull();
  });

  it('una convocatoria no visible no existe para el voluntario', async () => {
    const { search, getDetail } = setup();
    search.detail = null;
    await expect(getDetail.execute(VOLUNTEER, 'opp-x', {})).rejects.toThrow(
      NotFoundError,
    );
  });
});
