import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../../src/database/data-source.js';
import { AccountActionTokenOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/account-action-token.orm.entity.js';
import { OrganizationOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/organization.orm.entity.js';
import { RefreshTokenOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/refresh-token.orm.entity.js';
import { UserOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/user.orm.entity.js';
import {
  DepartmentOrmEntity,
  DistrictOrmEntity,
  ProvinceOrmEntity,
} from '../../src/modules/location/infrastructure/out/persistence/location.orm.entity.js';
import { GeocodingCacheOrmEntity } from '../../src/modules/opportunity/infrastructure/out/geocoding/geocoding-cache.orm.entity.js';
import {
  OpportunityImageOrmEntity,
  OpportunityOrmEntity,
} from '../../src/modules/opportunity/infrastructure/out/persistence/opportunity.orm.entity.js';
import { ProfileOrmEntity } from '../../src/modules/profile/infrastructure/out/persistence/profile.orm.entity.js';

/**
 * DataSource for adapter tests. Entities are listed explicitly: a glob makes
 * TypeORM import .ts files natively, which fails under Vitest.
 */
export function createTestDataSource(): DataSource {
  return new DataSource({
    ...dataSourceOptions,
    entities: [
      OrganizationOrmEntity,
      UserOrmEntity,
      RefreshTokenOrmEntity,
      AccountActionTokenOrmEntity,
      ProfileOrmEntity,
      DepartmentOrmEntity,
      ProvinceOrmEntity,
      DistrictOrmEntity,
      OpportunityOrmEntity,
      OpportunityImageOrmEntity,
      GeocodingCacheOrmEntity,
    ],
    migrations: [],
  });
}

/** The territorial division is reference data loaded by a migration: never truncated. */
export async function truncateIdentityTables(dataSource: DataSource) {
  await dataSource.query(
    'TRUNCATE opportunity_images, opportunities, geocoding_cache, account_action_tokens, refresh_tokens, profiles, users, organizations CASCADE',
  );
}
