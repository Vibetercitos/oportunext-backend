import type { Role } from '../../../shared/domain/role.js';
import type { Email } from './email.js';

export interface UserProps {
  id: string;
  email: Email;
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
    passwordHash: string;
    consentVersion: string;
    now: Date;
  }): User {
    return new User({
      id: params.id,
      email: params.email,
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
    organizationId: string;
    now: Date;
  }): User {
    return new User({
      id: params.id,
      email: params.email,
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
    passwordHash: string;
    now: Date;
  }): User {
    return new User({
      id: params.id,
      email: params.email,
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
