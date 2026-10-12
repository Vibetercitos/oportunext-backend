import { Inject, Injectable } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { AccountActionTokenRepositoryPort } from '../../../application/ports/account-action-token.repository.port.js';
import type {
  AccountActionToken,
  AccountActionType,
} from '../../../domain/account-action-token.js';
import { AccountActionTokenOrmEntity } from './account-action-token.orm.entity.js';
import {
  accountActionTokenToDomain,
  accountActionTokenToOrm,
} from './identity.mappers.js';

@Injectable()
export class TypeOrmAccountActionTokenRepository extends AccountActionTokenRepositoryPort {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {
    super();
  }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(
      AccountActionTokenOrmEntity,
    );
  }

  async insert(token: AccountActionToken): Promise<void> {
    await this.repository.insert(accountActionTokenToOrm(token));
  }

  async findByHash(tokenHash: string): Promise<AccountActionToken | null> {
    const row = await this.repository.findOneBy({ tokenHash });
    return row ? accountActionTokenToDomain(row) : null;
  }

  async markUsed(id: string, at: Date): Promise<boolean> {
    const result = await this.repository.update(
      { id, usedAt: IsNull() },
      { usedAt: at },
    );
    return result.affected === 1;
  }

  async invalidateUnused(
    userId: string,
    type: AccountActionType,
    at: Date,
  ): Promise<void> {
    await this.repository.update(
      { userId, type, usedAt: IsNull() },
      { usedAt: at },
    );
  }
}
