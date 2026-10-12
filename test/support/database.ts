import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../../src/database/data-source.js';
import { AccountActionTokenOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/account-action-token.orm.entity.js';
import { OrganizationOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/organization.orm.entity.js';
import { RefreshTokenOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/refresh-token.orm.entity.js';
import { UserOrmEntity } from '../../src/modules/identity/infrastructure/out/persistence/user.orm.entity.js';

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
    ],
    migrations: [],
  });
}

export async function truncateIdentityTables(dataSource: DataSource) {
  await dataSource.query(
    'TRUNCATE account_action_tokens, refresh_tokens, users, organizations CASCADE',
  );
}
