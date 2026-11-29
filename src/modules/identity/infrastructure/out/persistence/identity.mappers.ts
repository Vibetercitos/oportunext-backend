import { toCause } from '../../../../../shared/domain/cause.js';
import { AccountActionToken } from '../../../domain/account-action-token.js';
import { Email } from '../../../domain/email.js';
import { Organization } from '../../../domain/organization.js';
import { RefreshToken } from '../../../domain/refresh-token.js';
import { User } from '../../../domain/user.js';
import { AccountActionTokenOrmEntity } from './account-action-token.orm.entity.js';
import { OrganizationOrmEntity } from './organization.orm.entity.js';
import { RefreshTokenOrmEntity } from './refresh-token.orm.entity.js';
import { UserOrmEntity } from './user.orm.entity.js';

/** Domain <-> persistence mappers: tables and domain change independently. */

export function userToDomain(row: UserOrmEntity): User {
  return User.restore({
    id: row.id,
    email: Email.create(row.email),
    firstName: row.firstName,
    lastName: row.lastName,
    passwordHash: row.passwordHash,
    role: row.role,
    organizationId: row.organizationId,
    isActive: row.isActive,
    consentAcceptedAt: row.consentAcceptedAt,
    consentVersion: row.consentVersion,
    createdAt: row.createdAt,
  });
}

export function userToOrm(user: User): UserOrmEntity {
  const props = user.toProps();
  return Object.assign(new UserOrmEntity(), {
    ...props,
    email: props.email.value,
  });
}

export function organizationToDomain(row: OrganizationOrmEntity): Organization {
  return Organization.restore({
    id: row.id,
    name: row.name,
    isActive: row.isActive,
    description: row.description,
    // `category` covers rows written by code older than `causes`.
    causes: row.causes?.length ? row.causes : [toCause(row.category)].filter((cause) => cause !== null),
    department: row.department,
    province: row.province,
    district: row.district,
    logoKey: row.logoKey,
    galleryKeys: row.galleryKeys,
    socialLinks: row.socialLinks,
    createdAt: row.createdAt,
  });
}

export function organizationToOrm(
  organization: Organization,
): OrganizationOrmEntity {
  const props = organization.toProps();
  // `category` keeps the first cause until the contraction, for a rollback.
  return Object.assign(new OrganizationOrmEntity(), props, { category: props.causes[0] ?? null });
}

export function refreshTokenToDomain(row: RefreshTokenOrmEntity): RefreshToken {
  return RefreshToken.restore({
    id: row.id,
    userId: row.userId,
    familyId: row.familyId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    replacedAt: row.replacedAt,
    revokedAt: row.revokedAt,
  });
}

export function refreshTokenToOrm(token: RefreshToken): RefreshTokenOrmEntity {
  return Object.assign(new RefreshTokenOrmEntity(), token.toProps());
}

export function accountActionTokenToDomain(
  row: AccountActionTokenOrmEntity,
): AccountActionToken {
  return AccountActionToken.restore({
    id: row.id,
    userId: row.userId,
    type: row.type,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
  });
}

export function accountActionTokenToOrm(
  token: AccountActionToken,
): AccountActionTokenOrmEntity {
  return Object.assign(new AccountActionTokenOrmEntity(), token.toProps());
}
