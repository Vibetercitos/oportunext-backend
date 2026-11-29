import type { Role } from '../../../shared/domain/role.js';
import type { Email } from './email.js';
import type { PersonName } from './person-name.js';

export interface UserProps {
  id: string;
  email: Email;
  /** Null only in accounts created before names were asked for. */
  firstName: string | null;
  lastName: string | null;
  passwordHash: string | null;
  role: Role;
  organizationId: string | null;
  isActive: boolean;
  consentAcceptedAt: Date | null;
  consentVersion: string | null;
  createdAt: Date;
}

/**
 * A volunteer registers with a password and consent; a manager is created by
 * the admin without a password and belongs to one organization; admins come
 * from the deploy seed.
 */
export class User {
  private constructor(private readonly props: UserProps) {}

  static registerVolunteer(params: {
    id: string;
    email: Email;
    name: PersonName;
    passwordHash: string;
    consentVersion: string;
    now: Date;
  }): User {
    return new User({
      id: params.id,
      email: params.email,
      firstName: params.name?.firstName ?? null,
      lastName: params.name?.lastName ?? null,
      passwordHash: params.passwordHash,
      role: 'volunteer',
      organizationId: null,
      isActive: true,
      consentAcceptedAt: params.now,
      consentVersion: params.consentVersion,
      createdAt: params.now,
    });
  }

  static createManager(params: {
    id: string;
    email: Email;
    name: PersonName;
    organizationId: string;
    now: Date;
  }): User {
    return new User({
      id: params.id,
      email: params.email,
      firstName: params.name?.firstName ?? null,
      lastName: params.name?.lastName ?? null,
      passwordHash: null,
      role: 'manager',
      organizationId: params.organizationId,
      isActive: true,
      consentAcceptedAt: null,
      consentVersion: null,
      createdAt: params.now,
    });
  }

  static createAdmin(params: {
    id: string;
    email: Email;
    name: PersonName | null;
    passwordHash: string;
    now: Date;
  }): User {
    return new User({
      id: params.id,
      email: params.email,
      firstName: params.name?.firstName ?? null,
      lastName: params.name?.lastName ?? null,
      passwordHash: params.passwordHash,
      role: 'admin',
      organizationId: null,
      isActive: true,
      consentAcceptedAt: null,
      consentVersion: null,
      createdAt: params.now,
    });
  }

  static restore(props: UserProps): User {
    return new User({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get email(): Email {
    return this.props.email;
  }

  get firstName(): string | null {
    return this.props.firstName;
  }

  get lastName(): string | null {
    return this.props.lastName;
  }

  /** Accounts created before the names were asked for must complete them. */
  get needsName(): boolean {
    return !this.props.firstName || !this.props.lastName;
  }

  rename(name: PersonName): void {
    this.props.firstName = name.firstName;
    this.props.lastName = name.lastName;
  }

  get passwordHash(): string | null {
    return this.props.passwordHash;
  }

  get role(): Role {
    return this.props.role;
  }

  get organizationId(): string | null {
    return this.props.organizationId;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  get isAdmin(): boolean {
    return this.props.role === 'admin';
  }

  get isManager(): boolean {
    return this.props.role === 'manager';
  }

  setPassword(passwordHash: string): void {
    this.props.passwordHash = passwordHash;
  }

  activate(): void {
    this.props.isActive = true;
  }

  deactivate(): void {
    this.props.isActive = false;
  }

  toProps(): UserProps {
    return { ...this.props };
  }
}
