import {
  type FactoryProvider,
  type InjectionToken,
  Module,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationOpportunityMilestone } from './application/ports/organization-opportunity-milestone.port.js';
import { TypeOrmOrganizationOpportunityMilestone } from './infrastructure/out/persistence/typeorm-organization-opportunity-milestone.js';
import { Clock } from '../../shared/application/clock.port.js';
import type { Env } from '../../shared/config/env.js';
import { cloudinaryCredentialsFrom } from '../../shared/infrastructure/cloudinary.js';
import { LocationPort } from '../location/application/ports/location.port.js';
import { LocationModule } from '../location/location.module.js';
import { ApplicationCountModule } from '../application/application-count.module.js';
import { ApplicationCountPort } from '../application/application/ports/application-count.port.js';
import { OpportunityAccess } from './application/opportunity-access.js';
import { OpportunityPresenter } from './application/opportunity-presenter.js';
import { GeocodingPort } from './application/ports/geocoding.port.js';
import { OpportunityImageStoragePort } from './application/ports/opportunity-image-storage.port.js';
import {
  OpportunityPort,
  OpportunityRemovalPort,
} from './application/ports/opportunity.port.js';
import { OpportunityQueryPort } from './application/ports/opportunity.query.port.js';
import { OpportunityRepositoryPort } from './application/ports/opportunity.repository.port.js';
import { OrganizationOpportunitiesPort } from '../identity/application/ports/organization-opportunities.port.js';
import { OpportunityCatalogPort } from './application/ports/opportunity-catalog.port.js';
import { OpportunitySearchPort } from './application/ports/opportunity-search.port.js';
import { VolunteerLocationPort } from './application/ports/volunteer-location.port.js';
import { GeocodeAddress } from './application/use-cases/geocode-address.use-case.js';
import {
  GetOpportunityDetail,
  ReferenceResolver,
  SearchOpportunities,
} from './application/use-cases/opportunity-search.use-cases.js';
import { EmbeddingPort } from './application/ports/embedding.port.js';
import { OpportunityEmbeddingRepositoryPort } from './application/ports/opportunity-embedding.repository.port.js';
import { RefreshOpportunityEmbeddings } from './application/use-cases/refresh-opportunity-embeddings.use-case.js';
import { EmbeddingRefreshScheduler } from './infrastructure/in/jobs/embedding-refresh.scheduler.js';
import { OpportunityEmbeddingOrmEntity } from './infrastructure/out/embedding/opportunity-embedding.orm.entity.js';
import {
  DisabledEmbedder,
  TransformersEmbedder,
} from './infrastructure/out/embedding/transformers-embedder.js';
import { TypeOrmOpportunityEmbeddings } from './infrastructure/out/embedding/typeorm-opportunity-embeddings.js';
import { FieldClassifierPort } from './application/ports/field-classifier.port.js';
import { OpportunityFieldRepositoryPort } from './application/ports/opportunity-field.repository.port.js';
import { ClassifyOpportunityFields } from './application/use-cases/classify-opportunity-fields.use-case.js';
import {
  CorrectOpportunityFields,
  ListFieldReviewQueue,
} from './application/use-cases/opportunity-field-review.use-cases.js';
import { FieldClassificationScheduler } from './infrastructure/in/jobs/field-classification.scheduler.js';
import {
  JsonFieldClassifier,
  loadFieldModel,
} from './infrastructure/out/field-classifier/json-field-classifier.js';
import { TypeOrmOpportunityFields } from './infrastructure/out/persistence/typeorm-opportunity-fields.js';
import { VisibleOpportunitiesOfOrganization } from './application/use-cases/organization-opportunities.js';
import {
  CreateOpportunity,
  GetOwnOpportunity,
  PublishOpportunity,
  UpdateOpportunity,
} from './application/use-cases/opportunity-editing.use-cases.js';
import {
  ConfirmImage,
  RemoveImage,
  RequestImageUpload,
} from './application/use-cases/opportunity-images.use-cases.js';
import {
  ListAllOpportunities,
  ListOwnOpportunities,
} from './application/use-cases/opportunity-listing.use-cases.js';
import {
  OpportunityDirectory,
  RemoveOpportunity,
  VolunteerOpportunityCatalog,
} from './application/use-cases/opportunity-public-ports.js';
import { AdminOpportunitiesController } from './infrastructure/in/http/admin-opportunities.controller.js';
import { OpportunitySearchController } from './infrastructure/in/http/opportunity-search.controller.js';
import { OpportunityController } from './infrastructure/in/http/opportunity.controller.js';
import { GeocodingCacheOrmEntity } from './infrastructure/out/geocoding/geocoding-cache.orm.entity.js';
import {
  DisabledGeocoder,
  GeocodingCacheStore,
  NominatimGeocoder,
} from './infrastructure/out/geocoding/nominatim-geocoder.js';
import { TypeOrmGeocodingCache } from './infrastructure/out/geocoding/typeorm-geocoding-cache.js';
import {
  OpportunityImageOrmEntity,
  OpportunityOrmEntity,
} from './infrastructure/out/persistence/opportunity.orm.entity.js';
import { ProfileVolunteerLocation } from './infrastructure/out/persistence/profile-volunteer-location.js';
import { TypeOrmOpportunityQuery } from './infrastructure/out/persistence/typeorm-opportunity.query.js';
import { TypeOrmOpportunitySearch } from './infrastructure/out/persistence/typeorm-opportunity.search.js';
import { TypeOrmOpportunityRepository } from './infrastructure/out/persistence/typeorm-opportunity.repository.js';
import { CloudinaryImageStorage } from './infrastructure/out/storage/cloudinary-image-storage.js';

/** Use cases are plain classes: the module builds them with their ports. */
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

const opportunities = OpportunityRepositoryPort;
const queries = OpportunityQueryPort;
const storage = OpportunityImageStoragePort;
const access = OpportunityAccess;
const presenter = OpportunityPresenter;
const clock = Clock;

/**
 * Opportunities of `convocatorias/publicacion`. Exports only its public
 * ports: other modules never write the `opportunities` table (ADR-005).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      OpportunityOrmEntity,
      OpportunityImageOrmEntity,
      GeocodingCacheOrmEntity,
      OpportunityEmbeddingOrmEntity,
    ]),
    LocationModule,
    ApplicationCountModule,
  ],
  // Order matters: GET /opportunities/mine must be matched before /:id.
  controllers: [
    OpportunityController,
    AdminOpportunitiesController,
    OpportunitySearchController,
  ],
  providers: [
    { provide: opportunities, useClass: TypeOrmOpportunityRepository },
    { provide: queries, useClass: TypeOrmOpportunityQuery },
    { provide: OpportunitySearchPort, useClass: TypeOrmOpportunitySearch },
    { provide: VolunteerLocationPort, useClass: ProfileVolunteerLocation },
    { provide: GeocodingCacheStore, useClass: TypeOrmGeocodingCache },
    {
      provide: GeocodingPort,
      useFactory: (
        config: ConfigService<Env, true>,
        cache: GeocodingCacheStore,
      ) =>
        config.get('GEOCODING_PROVIDER', { infer: true }) === 'nominatim'
          ? new NominatimGeocoder(
              {
                baseUrl: config.get('GEOCODING_BASE_URL', { infer: true }),
                userAgent: config.get('GEOCODING_USER_AGENT', { infer: true })!,
              },
              cache,
            )
          : new DisabledGeocoder(),
      inject: [ConfigService, GeocodingCacheStore],
    },
    {
      provide: storage,
      useFactory: (config: ConfigService<Env, true>) =>
        new CloudinaryImageStorage(cloudinaryCredentialsFrom(config)),
      inject: [ConfigService],
    },
    useCase(OpportunityAccess, [opportunities, LocationPort]),
    useCase(OpportunityPresenter, [queries, storage]),
    useCase(CreateOpportunity, [opportunities, access, presenter, clock]),
    useCase(UpdateOpportunity, [opportunities, access, presenter, clock]),
    useCase(PublishOpportunity, [opportunities, access, presenter, clock]),
    useCase(GetOwnOpportunity, [access, presenter, clock]),
    useCase(ListOwnOpportunities, [queries, presenter, clock, ApplicationCountPort]),
    useCase(ListAllOpportunities, [queries, presenter, clock]),
    useCase(GeocodeAddress, [LocationPort, GeocodingPort]),
    useCase(RequestImageUpload, [access, storage, clock]),
    useCase(ConfirmImage, [opportunities, access, storage, presenter, clock]),
    useCase(RemoveImage, [opportunities, access, storage, presenter, clock]),
    {
      provide: OpportunityPort,
      useFactory: (repository: OpportunityRepositoryPort, systemClock: Clock) =>
        new OpportunityDirectory(repository, systemClock),
      inject: [opportunities, clock],
    },
    {
      provide: EmbeddingPort,
      useFactory: (config: ConfigService<Env, true>) => {
        if (config.get('EMBEDDINGS_PROVIDER', { infer: true }) !== 'transformers') {
          return new DisabledEmbedder();
        }
        const embedder = new TransformersEmbedder({
          cacheDir: config.get('EMBEDDINGS_CACHE_DIR', { infer: true }),
          allowRemoteModels: config.get('EMBEDDINGS_ALLOW_REMOTE', { infer: true }),
        });
        // Loads in the background so the first search does not pay it.
        embedder.warmUp();
        return embedder;
      },
      inject: [ConfigService],
    },
    {
      provide: OpportunityEmbeddingRepositoryPort,
      useClass: TypeOrmOpportunityEmbeddings,
    },
    useCase(RefreshOpportunityEmbeddings, [
      OpportunityEmbeddingRepositoryPort,
      EmbeddingPort,
      clock,
    ]),
    {
      provide: EmbeddingRefreshScheduler,
      useFactory: (
        config: ConfigService<Env, true>,
        refresh: RefreshOpportunityEmbeddings,
      ) =>
        config.get('EMBEDDINGS_PROVIDER', { infer: true }) === 'transformers'
          ? new EmbeddingRefreshScheduler(
              refresh,
              config.get('EMBEDDINGS_REFRESH_MINUTES', { infer: true }),
            )
          : null,
      inject: [ConfigService, RefreshOpportunityEmbeddings],
    },
    {
      provide: FieldClassifierPort,
      useFactory: (embeddings: EmbeddingPort) => new JsonFieldClassifier(loadFieldModel(), embeddings),
      inject: [EmbeddingPort],
    },
    { provide: OpportunityFieldRepositoryPort, useClass: TypeOrmOpportunityFields },
    useCase(ClassifyOpportunityFields, [OpportunityFieldRepositoryPort, FieldClassifierPort, clock]),
    useCase(ListFieldReviewQueue, [OpportunityFieldRepositoryPort, FieldClassifierPort, clock]),
    useCase(CorrectOpportunityFields, [OpportunityFieldRepositoryPort, clock]),
    {
      provide: FieldClassificationScheduler,
      useFactory: (config: ConfigService<Env, true>, classify: ClassifyOpportunityFields) =>
        config.get('FIELD_CLASSIFICATION_ENABLED', { infer: true })
          ? new FieldClassificationScheduler(
              classify,
              config.get('FIELD_CLASSIFICATION_INTERVAL_MINUTES', { infer: true }),
            )
          : null,
      inject: [ConfigService, ClassifyOpportunityFields],
    },
    useCase(ReferenceResolver, [VolunteerLocationPort, LocationPort]),
    useCase(SearchOpportunities, [
      OpportunitySearchPort,
      ReferenceResolver,
      storage,
      clock,
      EmbeddingPort,
    ]),
    useCase(GetOpportunityDetail, [
      OpportunitySearchPort,
      ReferenceResolver,
      storage,
      clock,
    ]),
    {
      provide: OrganizationOpportunitiesPort,
      useFactory: (search: OpportunitySearchPort, systemClock: Clock) =>
        new VisibleOpportunitiesOfOrganization(search, systemClock),
      inject: [OpportunitySearchPort, clock],
    },
    {
      provide: OpportunityRemovalPort,
      useFactory: (repository: OpportunityRepositoryPort, systemClock: Clock) =>
        new RemoveOpportunity(repository, systemClock),
      inject: [opportunities, clock],
    },
    useCase(VolunteerOpportunityCatalog, [
      OpportunitySearchPort,
      VolunteerLocationPort,
      LocationPort,
      storage,
      clock,
    ]),
    { provide: OpportunityCatalogPort, useExisting: VolunteerOpportunityCatalog },
    { provide: OrganizationOpportunityMilestone, useClass: TypeOrmOrganizationOpportunityMilestone },
  ],
  exports: [
    OpportunityCatalogPort,
    OpportunityPort,
    OpportunityQueryPort,
    OpportunityRemovalPort,
    OrganizationOpportunitiesPort,
    OrganizationOpportunityMilestone,
  ],
})
export class OpportunityModule {}
