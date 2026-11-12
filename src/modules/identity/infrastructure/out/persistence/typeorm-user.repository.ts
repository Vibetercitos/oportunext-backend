import { Injectable } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import type {
  Page,
  PageQuery,
} from '../../../../../shared/application/pagination.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type ListableRole,
  type UserListItem,
  UserRepositoryPort,
} from '../../../application/ports/user.repository.port.js';
import type { Email } from '../../../domain/email.js';
import { EmailAlreadyRegisteredError } from '../../../domain/errors.js';
import type { User } from '../../../domain/user.js';
import { userToDomain, userToOrm } from './identity.mappers.js';
import { UserOrmEntity } from './user.orm.entity.js';

const UNIQUE_VIOLATION = '23505';

function isUniqueEmailViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return (
    driverError.code === UNIQUE_VIOLATION &&
    driverError.constraint === 'UQ_users_email'
  );
}

@Injectable()
export class TypeOrmUserRepository extends UserRepositoryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(UserOrmEntity);
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.repository.findOneBy({ id });
    return row ? userToDomain(row) : null;
  }

  async findByEmail(email: Email): Promise<User | null> {
    const row = await this.repository.findOneBy({ email: email.value });
    return row ? userToDomain(row) : null;
  }

  existsByEmail(email: Email): Promise<boolean> {
    return this.repository.existsBy({ email: email.value });
  }

  existsAdmin(): Promise<boolean> {
    return this.repository.existsBy({ role: 'admin' });
  }

  async insert(user: User): Promise<void> {
    try {
      await this.repository.insert(userToOrm(user));
    } catch (error) {
      // Two simultaneous registrations: the unique index decides.
      if (isUniqueEmailViolation(error))
        throw new EmailAlreadyRegisteredError();
      throw error;
    }
  }

  async update(user: User): Promise<void> {
    const { id, ...changes } = userToOrm(user);
    await this.repository.update({ id }, changes);
  }

  async findManagerIdsByOrganization(
    organizationId: string,
  ): Promise<string[]> {
    const rows = await this.repository.find({
      select: { id: true },
      where: { organizationId, role: 'manager' },
    });
    return rows.map((row) => row.id);
  }

  async list(
    query: PageQuery & { role?: ListableRole },
  ): Promise<Page<UserListItem>> {
    const builder = this.repository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.organization', 'organization')
      .where('user.role IN (:...roles)', {
        roles: query.role ? [query.role] : ['volunteer', 'manager'],
      })
      .orderBy('user.createdAt', 'DESC')
      .addOrderBy('user.id', 'ASC')
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize);

    const [rows, total] = await builder.getManyAndCount();
    const profiles = rows.length
      ? await currentEntityManager(this.dataSource).query(
          'SELECT user_id, first_name, last_name, department, district FROM profiles WHERE user_id = ANY($1::uuid[])',
          [rows.map((row) => row.id)],
        ) as { user_id: string; first_name: string; last_name: string; department: string | null; district: string | null }[]
      : [];
    const profileByUser = new Map(profiles.map((profile) => [profile.user_id, profile]));
    return {
      items: rows.map((row) => ({
        displayName: profileByUser.has(row.id) ? `${profileByUser.get(row.id)!.first_name} ${profileByUser.get(row.id)!.last_name}`.trim() : null,
        department: profileByUser.get(row.id)?.department ?? null,
        district: profileByUser.get(row.id)?.district ?? null,
        id: row.id,
        email: row.email,
        role: row.role as ListableRole,
        isActive: row.isActive,
        organization: row.organization
          ? { id: row.organization.id, name: row.organization.name }
          : null,
        createdAt: row.createdAt,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
