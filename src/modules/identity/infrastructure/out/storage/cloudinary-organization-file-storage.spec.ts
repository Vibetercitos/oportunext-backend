import { v2 as cloudinary } from 'cloudinary';
import {
  ServiceUnavailableError,
  ValidationError,
} from '../../../../../shared/domain/application-error.js';
import type { CloudinaryClient } from '../../../../../shared/infrastructure/cloudinary.js';
import { CloudinaryOrganizationFileStorage } from './cloudinary-organization-file-storage.js';

const credentials = { cloudName: 'demo', apiKey: '1234', apiSecret: 'secret' };
const organizationId = '0b5d7c1e-2222-4333-8444-955566667777';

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

describe('CloudinaryOrganizationFileStorage', () => {
  it('firma una subida pública dentro de la carpeta de la organización', async () => {
    const storage = new CloudinaryOrganizationFileStorage(credentials);
    const target = await storage.createUploadTarget({
      organizationId,
      type: 'logo',
      fileName: 'logo.webp',
      contentType: 'image/webp',
      sizeBytes: 1024,
    });
    const folder = `oportunext/organizations/${organizationId}/logo`;

    expect(target.method).toBe('POST');
    expect(target.key).toMatch(new RegExp(`^${folder}/[0-9a-f-]{36}$`));
    expect(target.fields).toMatchObject({
      public_id: target.key,
      asset_folder: folder,
      allowed_formats: 'jpg,png,webp',
    });
    expect(target.fields).not.toHaveProperty('type');
    expect(target.fields.signature).toBeTruthy();
  });

  it('rechaza una imagen de otra organización sin consultar Cloudinary', async () => {
    const resource = vi.fn(() => ({}));
    const storage = new CloudinaryOrganizationFileStorage(
      credentials,
      clientWith(resource),
    );

    await expect(
      storage.assertObjectExists({
        organizationId,
        type: 'gallery',
        key: 'oportunext/organizations/otra/gallery/x',
      }),
    ).rejects.toThrow(ValidationError);
    expect(resource).not.toHaveBeenCalled();
  });

  it('borra y rechaza un logo que supera el tamaño máximo', async () => {
    const folder = `oportunext/organizations/${organizationId}/logo`;
    const destroy = vi.fn(async () => ({ result: 'ok' }));
    const storage = new CloudinaryOrganizationFileStorage(
      credentials,
      clientWith(
        (publicId) => ({
          public_id: publicId,
          asset_folder: folder,
          format: 'png',
          bytes: 4 * 1024 * 1024,
        }),
        destroy,
      ),
    );

    await expect(
      storage.assertObjectExists({ organizationId, type: 'logo', key: `${folder}/a` }),
    ).rejects.toThrow(ValidationError);
    expect(destroy).toHaveBeenCalledWith(`${folder}/a`, expect.anything());
  });

  it('entrega la imagen pública optimizada desde la CDN', async () => {
    const storage = new CloudinaryOrganizationFileStorage(credentials);
    const key = `oportunext/organizations/${organizationId}/logo/a`;
    expect(await storage.createReadUrl(key)).toBe(
      `https://res.cloudinary.com/demo/image/upload/c_limit,f_auto,q_auto,w_1600/v1/${key}`,
    );
  });

  it('sin credenciales responde SERVICE_UNAVAILABLE', async () => {
    const storage = new CloudinaryOrganizationFileStorage(null);
    await expect(
      storage.createUploadTarget({
        organizationId,
        type: 'logo',
        fileName: 'l.png',
        contentType: 'image/png',
        sizeBytes: 10,
      }),
    ).rejects.toThrow(ServiceUnavailableError);
  });
});
