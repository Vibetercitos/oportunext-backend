import { createHash } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import {
  ServiceUnavailableError,
  ValidationError,
} from '../../../../../shared/domain/application-error.js';
import type { CloudinaryClient } from '../../../../../shared/infrastructure/cloudinary.js';
import { CloudinaryProfileFileStorage } from './cloudinary-profile-file-storage.js';

const credentials = { cloudName: 'demo', apiKey: '1234', apiSecret: 'secret' };
const userId = '6f1c2a9e-1111-4222-8333-944455556666';
const NOW = 1791844301;

function clientWith(
  resource: (publicId: string) => unknown,
  destroy = vi.fn(async () => ({ result: 'ok' })),
): CloudinaryClient {
  return {
    api: {
      resource: async (publicId: string) => {
        const value = resource(publicId);
        if (value instanceof Error) throw value;
        return value;
      },
    },
    uploader: { destroy },
    url: cloudinary.url,
    utils: cloudinary.utils,
  } as unknown as CloudinaryClient;
}

const notFound = () =>
  Object.assign(new Error('Resource not found'), { error: { http_code: 404 } });

describe('CloudinaryProfileFileStorage', () => {
  it('firma una subida privada dentro de la carpeta del voluntario', async () => {
    const storage = new CloudinaryProfileFileStorage(
      credentials,
      undefined,
      () => NOW,
    );
    const target = await storage.createUploadTarget({
      userId,
      type: 'profile_photo',
      fileName: 'foto.png',
      contentType: 'image/png',
      sizeBytes: 1024,
    });
    const folder = `oportunext/profiles/${userId}/profile-photo`;

    expect(target).toMatchObject({
      method: 'POST',
      uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
      requiredHeaders: {},
      expiresInSeconds: 3600,
    });
    expect(target.key).toMatch(new RegExp(`^${folder}/[0-9a-f-]{36}$`));
    expect(target.fields).toMatchObject({
      public_id: target.key,
      asset_folder: folder,
      allowed_formats: 'jpg,png,webp',
      type: 'authenticated',
      timestamp: String(NOW),
      api_key: '1234',
    });
    const toSign = `allowed_formats=jpg,png,webp&asset_folder=${folder}&public_id=${target.key}&timestamp=${NOW}&type=authenticated`;
    expect(target.fields.signature).toBe(
      createHash('sha1').update(toSign + 'secret').digest('hex'),
    );
  });

  it('el CV solo admite PDF', async () => {
    const storage = new CloudinaryProfileFileStorage(credentials);
    const target = await storage.createUploadTarget({
      userId,
      type: 'cv',
      fileName: 'cv.pdf',
      contentType: 'application/pdf',
      sizeBytes: 1024,
    });

    expect(target.fields.allowed_formats).toBe('pdf');
    await expect(
      storage.createUploadTarget({
        userId,
        type: 'cv',
        fileName: 'cv.docx',
        contentType: 'application/msword',
        sizeBytes: 1024,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('una key fuera de la carpeta del voluntario se rechaza sin consultar Cloudinary', async () => {
    const resource = vi.fn(() => ({}));
    const storage = new CloudinaryProfileFileStorage(
      credentials,
      clientWith(resource),
    );

    await expect(
      storage.assertObjectExists({
        userId,
        type: 'cv',
        key: `oportunext/profiles/otro-usuario/cv/abc`,
      }),
    ).rejects.toThrow(ValidationError);
    expect(resource).not.toHaveBeenCalled();
  });

  it('acepta un archivo válido y rechaza uno que no existe', async () => {
    const folder = `oportunext/profiles/${userId}/cv`;
    const storage = new CloudinaryProfileFileStorage(
      credentials,
      clientWith((publicId) =>
        publicId.endsWith('/ok')
          ? { public_id: publicId, asset_folder: folder, format: 'pdf', bytes: 2048 }
          : notFound(),
      ),
    );

    await expect(
      storage.assertObjectExists({ userId, type: 'cv', key: `${folder}/ok` }),
    ).resolves.toBeUndefined();
    await expect(
      storage.assertObjectExists({ userId, type: 'cv', key: `${folder}/none` }),
    ).rejects.toThrow(ValidationError);
  });

  it('borra y rechaza un archivo subido que supera el tamaño o no tiene el formato permitido', async () => {
    const folder = `oportunext/profiles/${userId}/profile-photo`;
    const destroy = vi.fn(async () => ({ result: 'ok' }));
    const storage = new CloudinaryProfileFileStorage(
      credentials,
      clientWith(
        (publicId) => ({
          public_id: publicId,
          asset_folder: folder,
          format: publicId.endsWith('/gif') ? 'gif' : 'png',
          bytes: publicId.endsWith('/big') ? 4 * 1024 * 1024 : 1024,
        }),
        destroy,
      ),
    );

    await expect(
      storage.assertObjectExists({ userId, type: 'profile_photo', key: `${folder}/big` }),
    ).rejects.toThrow(ValidationError);
    await expect(
      storage.assertObjectExists({ userId, type: 'profile_photo', key: `${folder}/gif` }),
    ).rejects.toThrow(ValidationError);
    expect(destroy).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenCalledWith(
      `${folder}/big`,
      expect.objectContaining({ type: 'authenticated', resource_type: 'image' }),
    );
  });

  it('entrega las imágenes con URL firmada y el CV con un enlace de descarga que vence', async () => {
    const storage = new CloudinaryProfileFileStorage(
      credentials,
      undefined,
      () => NOW,
    );
    const photo = `oportunext/profiles/${userId}/profile-photo/a`;
    const cv = `oportunext/profiles/${userId}/cv/b`;

    const photoUrl = await storage.createReadUrl(photo);
    expect(photoUrl).toMatch(
      /^https:\/\/res\.cloudinary\.com\/demo\/image\/authenticated\/s--[^/]+--\/c_limit,f_auto,q_auto,w_1600\//,
    );
    expect(photoUrl).toContain(photo);

    const cvUrl = new URL(await storage.createReadUrl(cv));
    expect(cvUrl.origin + cvUrl.pathname).toBe(
      'https://api.cloudinary.com/v1_1/demo/image/download',
    );
    expect(cvUrl.searchParams.get('public_id')).toBe(cv);
    expect(cvUrl.searchParams.get('format')).toBe('pdf');
    expect(cvUrl.searchParams.get('type')).toBe('authenticated');
    expect(cvUrl.searchParams.get('expires_at')).toBe(String(NOW + 300));
    expect(cvUrl.searchParams.has('attachment')).toBe(false);
    expect(cvUrl.searchParams.get('signature')).toBeTruthy();
  });

  it('sin credenciales responde SERVICE_UNAVAILABLE', async () => {
    const storage = new CloudinaryProfileFileStorage(null);
    await expect(
      storage.createUploadTarget({
        userId,
        type: 'banner',
        fileName: 'b.png',
        contentType: 'image/png',
        sizeBytes: 10,
      }),
    ).rejects.toThrow(ServiceUnavailableError);
  });
});
