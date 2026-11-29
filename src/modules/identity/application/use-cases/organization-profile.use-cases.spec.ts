import type { Actor } from '../../../../shared/domain/actor.js';
import {
  ForbiddenError,
  NotFoundError,
} from '../../../../shared/domain/application-error.js';
import { Organization } from '../../domain/organization.js';
import { OrganizationProfilePresenter } from '../organization-profile-presenter.js';
import {
  type CreateOrganizationUploadInput,
  OrganizationFileStoragePort,
  type OrganizationUploadTarget,
} from '../ports/organization-file-storage.port.js';
import {
  OrganizationOpportunitiesPort,
  type PublishedOpportunity,
} from '../ports/organization-opportunities.port.js';
import { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';
import { GetOrganizationProfile } from './get-organization-profile.use-case.js';
import {
  ConfirmOrganizationGalleryImage,
  ConfirmOrganizationLogo,
  RequestOrganizationFileUpload,
} from './organization-files.use-cases.js';
import { UpdateOrganizationProfile } from './update-organization-profile.use-case.js';

class MemoryOrganizations extends OrganizationRepositoryPort {
  readonly rows = new Map<string, Organization>();

  async findById(id: string) {
    const organization = this.rows.get(id);
    return organization ? Organization.restore(organization.toProps()) : null;
  }

  async insert(organization: Organization) {
    this.rows.set(organization.id, Organization.restore(organization.toProps()));
  }

  async update(organization: Organization) {
    this.rows.set(organization.id, Organization.restore(organization.toProps()));
  }

  async list(): Promise<never> {
    throw new Error('not needed');
  }
}

class FakeStorage extends OrganizationFileStoragePort {
  asserted: { organizationId: string; type: string; key: string }[] = [];

  async createUploadTarget(
    input: CreateOrganizationUploadInput,
  ): Promise<OrganizationUploadTarget> {
    return {
      method: 'PUT',
      uploadUrl: `signed-put://${input.organizationId}/${input.type}`,
      key: `organizations/${input.organizationId}/${input.type}/a.webp`,
      expiresInSeconds: 60,
      requiredHeaders: {},
      fields: {},
    };
  }

  async assertObjectExists(params: {
    organizationId: string;
    type: string;
    key: string;
  }) {
    this.asserted.push(params);
  }

  async createReadUrl(key: string) {
    return `signed-get://${key}`;
  }
}

class EmptyOpportunities extends OrganizationOpportunitiesPort {
  async publishedBy(): Promise<PublishedOpportunity[]> {
    return [];
  }
}

function manager(orgId: string): Actor {
  return { userId: 'manager-1', role: 'manager', orgId };
}

function harness() {
  const organizations = new MemoryOrganizations();
  const storage = new FakeStorage();
  const presenter = new OrganizationProfilePresenter(
    storage,
    new EmptyOpportunities(),
  );
  const organization = Organization.create({
    id: 'org-1',
    name: 'Techo Perú',
    now: new Date('2026-10-12T10:00:00Z'),
  });
  organizations.rows.set(organization.id, organization);
  return {
    organizations,
    storage,
    presenter,
    getProfile: new GetOrganizationProfile(organizations, presenter),
    updateProfile: new UpdateOrganizationProfile(organizations, presenter),
    requestUpload: new RequestOrganizationFileUpload(storage),
    confirmLogo: new ConfirmOrganizationLogo(organizations, storage, presenter),
    confirmGalleryImage: new ConfirmOrganizationGalleryImage(
      organizations,
      storage,
      presenter,
    ),
  };
}

describe('GetOrganizationProfile', () => {
  it('cualquier rol autenticado puede ver el perfil', async () => {
    const h = harness();
    const view = await h.getProfile.execute('org-1');
    expect(view).toMatchObject({ id: 'org-1', name: 'Techo Perú' });
  });

  it('organización inexistente: NOT_FOUND', async () => {
    const h = harness();
    await expect(h.getProfile.execute('otra')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe('UpdateOrganizationProfile', () => {
  it('el gestor edita su propia organización', async () => {
    const h = harness();
    const view = await h.updateProfile.execute(manager('org-1'), 'org-1', {
      description: 'Apoyamos campañas comunitarias',
      causes: ['education', 'health'],
    });
    expect(view).toMatchObject({
      description: 'Apoyamos campañas comunitarias',
      causes: ['education', 'health'],
      // Compatibility with clients that read one value.
      category: 'education',
    });
  });

  it('un gestor no puede editar otra organización: FORBIDDEN', async () => {
    const h = harness();
    await expect(
      h.updateProfile.execute(manager('otra-org'), 'org-1', {
        description: 'intento',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('organización inexistente: NOT_FOUND', async () => {
    const h = harness();
    await expect(
      h.updateProfile.execute(manager('org-x'), 'org-x', {}),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('Subida de imágenes de la organización', () => {
  it('RequestOrganizationFileUpload rechaza a un gestor de otra organización', () => {
    const h = harness();
    expect(() =>
      h.requestUpload.execute(manager('otra-org'), 'org-1', 'logo', {
        fileName: 'logo.webp',
        contentType: 'image/webp',
        sizeBytes: 1000,
      }),
    ).toThrow(ForbiddenError);
  });

  it('ConfirmOrganizationLogo verifica el objeto subido y actualiza el perfil', async () => {
    const h = harness();
    const view = await h.confirmLogo.execute(
      manager('org-1'),
      'org-1',
      'organizations/org-1/logo/a.webp',
    );
    expect(h.storage.asserted).toEqual([
      { organizationId: 'org-1', type: 'logo', key: 'organizations/org-1/logo/a.webp' },
    ]);
    expect(view.logoUrl).toBe('signed-get://organizations/org-1/logo/a.webp');
  });

  it('ConfirmOrganizationGalleryImage agrega la imagen a la galería', async () => {
    const h = harness();
    const view = await h.confirmGalleryImage.execute(
      manager('org-1'),
      'org-1',
      'organizations/org-1/gallery/a.webp',
    );
    expect(view.galleryUrls).toEqual([
      'signed-get://organizations/org-1/gallery/a.webp',
    ]);
  });

  it('un gestor no puede confirmar imágenes de otra organización: FORBIDDEN', async () => {
    const h = harness();
    await expect(
      h.confirmLogo.execute(manager('otra-org'), 'org-1', 'key'),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
