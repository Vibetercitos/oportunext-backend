import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In, IsNull } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { RefreshTokenRepositoryPort } from '../../../application/ports/refresh-token.repository.port.js';
import type { RefreshToken } from '../../../domain/refresh-token.js';
import { refreshTokenToDomain, refreshTokenToOrm } from './identity.mappers.js';
import { RefreshTokenOrmEntity } from './refresh-token.orm.entity.js';

@Injectable()
export class TypeOrmRefreshTokenRepository extends RefreshTokenRepositoryPort {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {
    super();
  }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(
      RefreshTokenOrmEntity,
    );
  }

  async insert(token: RefreshToken): Promise<void> {
    await this.repository.insert(refreshTokenToOrm(token));
  }

  async findByHash(tokenHash: string): Promise<RefreshToken | null> {
    const row = await this.repository.findOneBy({ tokenHash });
    return row ? refreshTokenToDomain(row) : null;
  }

  async markReplaced(id: string, at: Date): Promise<boolean> {
    const result = await this.repository.update(
      { id, replacedAt: IsNull() },
      { replacedAt: at },
    );
    return result.affected === 1;
  }

  async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.repository.update(
      { familyId, revokedAt: IsNull() },
      { revokedAt: at },
    );
  }

  async revokeAllForUsers(userIds: string[], at: Date): Promise<void> {
    if (userIds.length === 0) return;
    await this.repository.update(
      { userId: In(userIds), revokedAt: IsNull() },
      { revokedAt: at },
    );
  }
}
