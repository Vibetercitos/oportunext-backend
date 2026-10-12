import type { Actor } from '../../../../shared/domain/actor.js';
import {
  ForbiddenError,
  NotFoundError,
} from '../../../../shared/domain/application-error.js';
import type {
  OrganizationFileStoragePort,
  OrganizationFileType,
  OrganizationUploadTarget,
} from '../ports/organization-file-storage.port.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';
import {
  OrganizationProfilePresenter,
  type OrganizationProfileView,
} from '../organization-profile-presenter.js';

export interface RequestOrganizationUploadInput {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export class RequestOrganizationFileUpload {
  constructor(private readonly storage: OrganizationFileStoragePort) {}

  execute(
    actor: Actor,
    organizationId: string,
    type: OrganizationFileType,
    input: RequestOrganizationUploadInput,
  ): Promise<OrganizationUploadTarget> {
    if (actor.orgId !== organizationId) throw new ForbiddenError();
    return this.storage.createUploadTarget({ organizationId, type, ...input });
  }
}

abstract class ConfirmOrganizationFile {
  constructor(
    protected readonly organizations: OrganizationRepositoryPort,
    protected readonly storage: OrganizationFileStoragePort,
    protected readonly presenter: OrganizationProfilePresenter,
  ) {}

  protected async organizationOf(actor: Actor, organizationId: string) {
    if (actor.orgId !== organizationId) throw new ForbiddenError();
    const organization = await this.organizations.findById(organizationId);
    if (!organization) throw new NotFoundError('organization');
    return organization;
  }
}

export class ConfirmOrganizationLogo extends ConfirmOrganizationFile {
  async execute(
    actor: Actor,
    organizationId: string,
    key: string,
  ): Promise<OrganizationProfileView> {
    const organization = await this.organizationOf(actor, organizationId);
    await this.storage.assertObjectExists({ organizationId, type: 'logo', key });
    organization.setLogoKey(key);
    await this.organizations.update(organization);
    return this.presenter.present(organization);
  }
}

export class ConfirmOrganizationGalleryImage extends ConfirmOrganizationFile {
  async execute(
    actor: Actor,
    organizationId: string,
    key: string,
  ): Promise<OrganizationProfileView> {
    const organization = await this.organizationOf(actor, organizationId);
    await this.storage.assertObjectExists({ organizationId, type: 'gallery', key });
    organization.addGalleryKey(key);
    await this.organizations.update(organization);
    return this.presenter.present(organization);
  }
}
