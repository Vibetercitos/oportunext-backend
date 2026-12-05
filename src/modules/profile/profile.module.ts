import {
  type FactoryProvider,
  type InjectionToken,
  Module,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock } from '../../shared/application/clock.port.js';
import type { Env } from '../../shared/config/env.js';
import { ValidationError } from '../../shared/domain/application-error.js';
import { cloudinaryCredentialsFrom } from '../../shared/infrastructure/cloudinary.js';
import { ProfileAccessPort } from './application/ports/profile-access.port.js';
import { ProfileCompletionPort } from './application/ports/profile-completion.port.js';
import { ProfileAccessService } from './application/profile-access.service.js';
import { ProfileCompletion } from './application/profile-completion.js';
import { ProfilePresenter } from './application/profile-presenter.js';
import { ProfileFileStoragePort } from './application/ports/profile-file-storage.port.js';
import { ProfileRepositoryPort } from './application/ports/profile.repository.port.js';
import {
  ConfirmProfileCv,
  ConfirmProfileImage,
  DeleteProfileImage,
  RequestProfileFileUpload,
} from './application/use-cases/profile-files.use-cases.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AccountNamePort } from './application/ports/account-name.port.js';
import { IdentityAccountName } from './infrastructure/out/adapters/identity-account-name.js';
import { GetOwnProfile } from './application/use-cases/get-own-profile.use-case.js';
import { SaveOwnProfile } from './application/use-cases/save-own-profile.use-case.js';
import { ProfileController } from './infrastructure/in/http/profile.controller.js';
import { ProfileOrmEntity } from './infrastructure/out/persistence/profile.orm.entity.js';
import { TypeOrmProfileRepository } from './infrastructure/out/persistence/typeorm-profile.repository.js';
import { CloudinaryProfileFileStorage } from './infrastructure/out/storage/cloudinary-profile-file-storage.js';
import { InMemoryProfileFileStorage } from './infrastructure/out/storage/in-memory-profile-file-storage.js';
import { S3ProfileFileStorage } from './infrastructure/out/storage/s3-profile-file-storage.js';

function useCase<T>(
  type: new (...args: any[]) => T,
  inject: InjectionToken[],
): FactoryProvider<T> {
  return {
    provide: type,
    useFactory: (...deps: unknown[]) => new type(...deps),
    inject,
  };
}

const profiles = ProfileRepositoryPort;
const storage = ProfileFileStoragePort;
const clock = Clock;

@Module({
  // IdentityModule provides AccountNamesPort; it does not depend on this module.
  imports: [TypeOrmModule.forFeature([ProfileOrmEntity]), IdentityModule],
  controllers: [ProfileController],
  providers: [
    { provide: profiles, useClass: TypeOrmProfileRepository },
    { provide: AccountNamePort, useClass: IdentityAccountName },
    {
      provide: storage,
      useFactory: (config: ConfigService<Env, true>) => {
        const driver = config.get('PROFILE_STORAGE_DRIVER', { infer: true });
        if (driver === 'memory') {
          return new InMemoryProfileFileStorage();
        }
        if (driver === 'cloudinary') {
          return new CloudinaryProfileFileStorage(cloudinaryCredentialsFrom(config));
        }
        const region = config.get('AWS_REGION', { infer: true });
        const bucket = config.get('AWS_S3_PROFILE_BUCKET', { infer: true });
        if (!region || !bucket) {
          throw new ValidationError([
            {
              field: 'AWS_S3_PROFILE_BUCKET',
              message: 'S3 profile bucket and region are required',
            },
          ]);
        }
        return new S3ProfileFileStorage(bucket, region);
      },
      inject: [ConfigService],
    },
    useCase(ProfilePresenter, [storage]),
    useCase(ProfileAccessService, [profiles, ProfilePresenter]),
    useCase(ProfileCompletion, [profiles]),
    { provide: ProfileAccessPort, useExisting: ProfileAccessService },
    { provide: ProfileCompletionPort, useExisting: ProfileCompletion },
    useCase(GetOwnProfile, [profiles, ProfilePresenter, AccountNamePort]),
    useCase(SaveOwnProfile, [profiles, ProfilePresenter, clock, AccountNamePort]),
    useCase(RequestProfileFileUpload, [storage]),
    useCase(ConfirmProfileCv, [profiles, storage, ProfilePresenter, clock]),
    useCase(ConfirmProfileImage, [profiles, storage, ProfilePresenter, clock]),
    useCase(DeleteProfileImage, [profiles, ProfilePresenter, clock]),
  ],
  // Other modules use only the public ports (recommendation reads profiles through the repository port).
  exports: [profiles, ProfileAccessPort, ProfileCompletionPort],
})
export class ProfileModule {}
