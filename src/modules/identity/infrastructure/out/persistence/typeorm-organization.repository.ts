import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import type {
  Page,
  PageQuery,
} from '../../../../../shared/application/pagination.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type OrganizationListItem,
  OrganizationRepositoryPort,
} from '../../../application/ports/organization.repository.port.js';
import type { Organization } from '../../../domain/organization.js';
import { organizationToDomain, organizationToOrm } from './identity.mappers.js';
import { OrganizationOrmEntity } from './organization.orm.entity.js';
import { UserOrmEntity } from './user.orm.entity.js';

@Injectable()
export class TypeOrmOrganizationRepository extends OrganizationRepositoryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  async findById(id: string): Promise<Organization | null> {
    const row = await this.manager
      .getRepository(OrganizationOrmEntity)
      .findOneBy({ id });
    return row ? organizationToDomain(row) : null;
  }

  async insert(organization: Organization): Promise<void> {
    await this.manager
      .getRepository(OrganizationOrmEntity)
      .insert(organizationToOrm(organization));
  }

  async update(organization: Organization): Promise<void> {
    const { id, ...changes } = organizationToOrm(organization);
    await this.manager
      .getRepository(OrganizationOrmEntity)
      .update({ id }, changes);
  }

  async list(query: PageQuery): Promise<Page<OrganizationListItem>> {
    const [rows, total] = await this.manager
      .getRepository(OrganizationOrmEntity)
      .findAndCount({
        order: { createdAt: 'DESC', id: 'ASC' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      });

    const managers = rows.length
      ? await this.manager.getRepository(UserOrmEntity).find({
          select: { id: true, email: true, organizationId: true, isActive: true, passwordHash: true },
          where: {
            organizationId: In(rows.map((row) => row.id)),
            role: 'manager',
          },
          order: { email: 'ASC' },
        })
      : [];
    const managerProfiles = managers.length
      ? await this.manager.query(
          'SELECT user_id, first_name, last_name FROM profiles WHERE user_id = ANY($1::uuid[])',
          [managers.map((manager) => manager.id)],
        ) as { user_id: string; first_name: string; last_name: string }[]
      : [];
    const profileByManager = new Map(managerProfiles.map((profile) => [profile.user_id, profile]));

    const opportunityCounts = rows.length
      ? await this.manager.query(
          'SELECT organization_id, COUNT(*)::int AS total FROM opportunities WHERE organization_id = ANY($1::uuid[]) GROUP BY organization_id',
          [rows.map((row) => row.id)],
        ) as { organization_id: string; total: number }[]
      : [];
    const countByOrganization = new Map(opportunityCounts.map((item) => [item.organization_id, item.total]));

    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        isActive: row.isActive,
        department: row.department,
        district: row.district,
        opportunityCount: countByOrganization.get(row.id) ?? 0,
        managers: managers
          .filter((manager) => manager.organizationId === row.id)
          .map((manager) => ({ id: manager.id, email: manager.email,
            displayName: profileByManager.has(manager.id) ? `${profileByManager.get(manager.id)!.first_name} ${profileByManager.get(manager.id)!.last_name}`.trim() : null,
            isActive: manager.isActive, pending: manager.passwordHash === null })),
        createdAt: row.createdAt,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
