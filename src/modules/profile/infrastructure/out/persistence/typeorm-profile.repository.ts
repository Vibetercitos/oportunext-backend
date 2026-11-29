import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { ProfileRepositoryPort } from '../../../application/ports/profile.repository.port.js';
import type { Profile } from '../../../domain/profile.js';
import { profileToDomain, profileToOrm } from './profile.mappers.js';
import { ProfileOrmEntity } from './profile.orm.entity.js';

@Injectable()
export class TypeOrmProfileRepository extends ProfileRepositoryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(ProfileOrmEntity);
  }

  async findByUserId(userId: string): Promise<Profile | null> {
    // The account names come from `users` through a read-only JOIN.
    const row = await this.repository.findOne({
      where: { userId },
      relations: { user: true },
    });
    return row ? profileToDomain(row) : null;
  }

  async insert(profile: Profile): Promise<void> {
    await this.repository.insert(profileToOrm(profile));
  }

  async update(profile: Profile): Promise<void> {
    const { id, ...changes } = profileToOrm(profile);
    await this.repository.update({ id }, changes);
  }
}
