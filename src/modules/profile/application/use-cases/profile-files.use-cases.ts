import type { Clock } from '../../../../shared/application/clock.port.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { ProfileFileType, ProfileImageType } from '../../domain/profile.js';
import { ProfilePresenter, type OwnerProfileView } from '../profile-presenter.js';
import type {
  ProfileFileStoragePort,
  ProfileUploadTarget,
} from '../ports/profile-file-storage.port.js';
import type { ProfileRepositoryPort } from '../ports/profile.repository.port.js';

export interface RequestUploadInput {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export class RequestProfileFileUpload {
  constructor(private readonly storage: ProfileFileStoragePort) {}

  execute(
    actor: Actor,
    type: ProfileFileType,
    input: RequestUploadInput,
  ): Promise<ProfileUploadTarget> {
    return this.storage.createUploadTarget({
      userId: actor.userId,
      type,
      ...input,
    });
  }
}

export class ConfirmProfileCv {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly storage: ProfileFileStoragePort,
    private readonly presenter: ProfilePresenter,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, key: string): Promise<OwnerProfileView> {
    const profile = await this.profiles.findByUserId(actor.userId);
    if (!profile) throw new NotFoundError('profile');
    await this.storage.assertObjectExists({ userId: actor.userId, type: 'cv', key });
    profile.setCvKey(key, this.clock.now());
    await this.profiles.update(profile);
    return this.presenter.owner(profile);
  }
}

export class ConfirmProfileImage {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly storage: ProfileFileStoragePort,
    private readonly presenter: ProfilePresenter,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    type: ProfileImageType,
    key: string,
  ): Promise<OwnerProfileView> {
    const profile = await this.profiles.findByUserId(actor.userId);
    if (!profile) throw new NotFoundError('profile');
    await this.storage.assertObjectExists({ userId: actor.userId, type, key });
    profile.setImageKey(type, key, this.clock.now());
    await this.profiles.update(profile);
    return this.presenter.owner(profile);
  }
}

export class DeleteProfileImage {
  constructor(
    private readonly profiles: ProfileRepositoryPort,
    private readonly presenter: ProfilePresenter,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, key: string): Promise<OwnerProfileView> {
    const profile = await this.profiles.findByUserId(actor.userId);
    if (!profile) throw new NotFoundError('profile');
    profile.removeImageKey(key, this.clock.now());
    await this.profiles.update(profile);
    return this.presenter.owner(profile);
  }
}
