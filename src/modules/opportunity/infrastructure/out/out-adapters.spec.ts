import { createHash } from 'node:crypto';
import { ServiceUnavailableError } from '../../../../shared/domain/application-error.js';
import {
  GeocodingCacheStore,
  NominatimGeocoder,
  type NominatimRuntime,
} from './geocoding/nominatim-geocoder.js';
import {
  type CloudinaryClient,
  CloudinaryImageStorage,
} from './storage/cloudinary-image-storage.js';

class MemoryCache extends GeocodingCacheStore {
  readonly rows = new Map<
    string,
    { point: { lat: number; lng: number } | null; expiresAt: Date }
  >();

  async find(hash: string, now: Date) {
    const row = this.rows.get(hash);
    return row && row.expiresAt > now ? { point: row.point } : null;
  }

  async save(entry: {
    hash: string;
    point: { lat: number; lng: number } | null;
    expiresAt: Date;
  }) {
    this.rows.set(entry.hash, {
      point: entry.point,
      expiresAt: entry.expiresAt,
    });
  }
}

const QUERY = {
  address: 'Av. Tullumayo 123',
  district: 'Wanchaq',
  province: 'Cusco',
  department: 'Cusco',
};

/** Fake time: `sleep` advances the clock instead of waiting. */
function runtimeWith(answers: (url: URL) => unknown[] | Error) {
  let now = Date.parse('2026-10-12T15:00:00Z');
  const requests: { url: URL; at: number; headers: Record<string, string> }[] =
    [];
  const runtime: NominatimRuntime = {
    now: () => now,
    sleep: async (ms) => {
      now += ms;
    },
    fetch: (async (input: URL, init?: RequestInit) => {
      requests.push({
        url: input,
        at: now,
        headers: init?.headers as Record<string, string>,
      });
      const answer = answers(input);
      if (answer instanceof Error) throw answer;
      return new Response(JSON.stringify(answer), { status: 200 });
    }) as typeof fetch,
  };
  return { runtime, requests, advance: (ms: number) => (now += ms) };
}

const DAY = 24 * 60 * 60 * 1000;

describe('NominatimGeocoder', () => {
  const options = {
    baseUrl: 'https://nominatim.test',
    userAgent: 'OportuNext/1.0 (contacto@oportunext.pe)',
  };

  it('consulta estructurada con User-Agent propio y limitada al Perú', async () => {
    const { runtime, requests } = runtimeWith(() => [
      { lat: '-13.5214', lon: '-71.9667' },
    ]);
    const geocoder = new NominatimGeocoder(options, new MemoryCache(), runtime);

    expect(await geocoder.geocode(QUERY)).toEqual({
      lat: -13.5214,
      lng: -71.9667,
    });
    const [{ url, headers }] = requests;
    expect(Object.fromEntries(url.searchParams)).toEqual({
      street: 'Av. Tullumayo 123',
      city: 'Wanchaq',
      county: 'Cusco',
      state: 'Cusco',
      countrycodes: 'pe',
      'accept-language': 'es',
      format: 'jsonv2',
      limit: '1',
    });
    expect(headers['User-Agent']).toBe(options.userAgent);
  });

  it('si la consulta estructurada no encuentra nada, prueba con texto libre', async () => {
    const { runtime, requests } = runtimeWith((url) =>
      url.searchParams.has('q') ? [{ lat: '-13.52', lon: '-71.97' }] : [],
    );
    const geocoder = new NominatimGeocoder(options, new MemoryCache(), runtime);

    expect(await geocoder.geocode(QUERY)).toEqual({ lat: -13.52, lng: -71.97 });
    expect(requests[1].url.searchParams.get('q')).toBe(
      'Av. Tullumayo 123, Wanchaq, Cusco, Cusco, Perú',
    );
  });

  it('la cola deja al menos un segundo entre peticiones', async () => {
    const { runtime, requests } = runtimeWith(() => []);
    const geocoder = new NominatimGeocoder(options, new MemoryCache(), runtime);

    await Promise.all([
      geocoder.geocode(QUERY),
      geocoder.geocode({ ...QUERY, address: 'Calle Belén 456' }),
    ]);

    expect(requests).toHaveLength(4);
    const gaps = requests.slice(1).map((r, i) => r.at - requests[i].at);
    expect(gaps.every((gap) => gap >= 1000)).toBe(true);
  });

  it('guarda los aciertos 30 días y no repite la consulta', async () => {
    const cache = new MemoryCache();
    const { runtime, requests, advance } = runtimeWith(() => [
      { lat: '-13.5214', lon: '-71.9667' },
    ]);
    const geocoder = new NominatimGeocoder(options, cache, runtime);

    await geocoder.geocode(QUERY);
    advance(29 * DAY);
    expect(
      await geocoder.geocode({ ...QUERY, address: ' av. TULLUMAYO 123 ' }),
    ).toEqual({
      lat: -13.5214,
      lng: -71.9667,
    });
    expect(requests).toHaveLength(1);

    advance(2 * DAY);
    await geocoder.geocode(QUERY);
    expect(requests).toHaveLength(2);
  });

  it('guarda los fallos un día', async () => {
    const cache = new MemoryCache();
    const { runtime, requests, advance } = runtimeWith(() => []);
    const geocoder = new NominatimGeocoder(options, cache, runtime);

    expect(await geocoder.geocode(QUERY)).toBeNull();
    expect(await geocoder.geocode(QUERY)).toBeNull();
    expect(requests).toHaveLength(2); // estructurada + libre, una sola vez

    advance(DAY + 1);
    await geocoder.geocode(QUERY);
    expect(requests).toHaveLength(4);
  });

  it('un error devuelve null y no se guarda en caché', async () => {
    const cache = new MemoryCache();
    const { runtime } = runtimeWith(() => new Error('timeout'));
    const geocoder = new NominatimGeocoder(options, cache, runtime);

    expect(await geocoder.geocode(QUERY)).toBeNull();
    expect(cache.rows.size).toBe(0);
  });
});

describe('CloudinaryImageStorage', () => {
  const credentials = {
    cloudName: 'demo',
    apiKey: '1234',
    apiSecret: 'secret',
  };
  const opportunityId = '6f1c2a9e-1111-4222-8333-944455556666';
  const folder = `oportunext/opportunities/${opportunityId}`;

  function clientWith(
    resource: (publicId: string) => unknown,
  ): CloudinaryClient {
    return {
      api: {
        resource: async (publicId: string) => {
          const value = resource(publicId);
          if (value instanceof Error) throw value;
          return value;
        },
      },
      uploader: { destroy: async () => ({ result: 'ok' }) },
      url: (publicId: string) => `https://res.cloudinary.com/demo/${publicId}`,
    } as unknown as CloudinaryClient;
  }

  it('la firma coincide con la de Cloudinary (SHA-1 de los parámetros ordenados)', async () => {
    const storage = new CloudinaryImageStorage(
      credentials,
      undefined,
      () => 1791844301,
    );
    const { uploadUrl, fields } = await storage.signUpload({ opportunityId });

    expect(uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect(fields).toMatchObject({
      api_key: '1234',
      asset_folder: folder,
      allowed_formats: 'jpg,png,webp',
      timestamp: '1791844301',
    });
    expect(fields.public_id).toMatch(new RegExp(`^${folder}/[0-9a-f-]{36}$`));
    const toSign = `allowed_formats=jpg,png,webp&asset_folder=${folder}&public_id=${fields.public_id}&timestamp=1791844301`;
    expect(fields.signature).toBe(
      createHash('sha1')
        .update(toSign + 'secret')
        .digest('hex'),
    );
  });

  it('una imagen fuera de la carpeta de su convocatoria se rechaza sin consultarla', async () => {
    const resource = vi.fn(() => ({}));
    const storage = new CloudinaryImageStorage(
      credentials,
      clientWith(resource),
    );

    expect(
      await storage.findUpload({
        opportunityId,
        publicId: 'oportunext/opportunities/otra/imagen',
      }),
    ).toBeNull();
    expect(resource).not.toHaveBeenCalled();
  });

  it('devuelve formato y tamaño de una imagen subida, y null si no existe', async () => {
    const storage = new CloudinaryImageStorage(
      credentials,
      clientWith((publicId) =>
        publicId.endsWith('/ok')
          ? {
              public_id: publicId,
              asset_folder: folder,
              format: 'PNG',
              bytes: 2048,
            }
          : Object.assign(new Error('Resource not found'), {
              error: { http_code: 404 },
            }),
      ),
    );

    expect(
      await storage.findUpload({ opportunityId, publicId: `${folder}/ok` }),
    ).toEqual({ publicId: `${folder}/ok`, format: 'png', bytes: 2048 });
    expect(
      await storage.findUpload({ opportunityId, publicId: `${folder}/none` }),
    ).toBeNull();
  });

  it('sin credenciales responde SERVICE_UNAVAILABLE', async () => {
    const storage = new CloudinaryImageStorage(null);
    await expect(storage.signUpload({ opportunityId })).rejects.toThrow(
      ServiceUnavailableError,
    );
  });

  it('entrega la imagen optimizada desde la CDN', () => {
    const storage = new CloudinaryImageStorage(credentials);
    expect(storage.url(`${folder}/a`)).toBe(
      `https://res.cloudinary.com/demo/image/upload/c_limit,f_auto,q_auto,w_1600/v1/${folder}/a`,
    );
  });
});
