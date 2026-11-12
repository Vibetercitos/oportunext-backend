import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';

export type ListableRole = 'volunteer' | 'manager';

export interface UserListItem {
  id: string;
  email: string;
  role: ListableRole;
  isActive: boolean;
  organization: { id: string; name: string } | null;
  createdAt: Date;
  displayName?: string | null;
  department?: string | null;
  district?: string | null;
}

export abstract class UserRepositoryPort {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: Email): Promise<User | null>;
  abstract existsByEmail(email: Email): Promise<boolean>;
  abstract existsAdmin(): Promise<boolean>;
  /** Throws EmailAlreadyRegisteredError if the email is already taken. */
  abstract insert(user: User): Promise<void>;
  abstract update(user: User): Promise<void>;
  abstract findManagerIdsByOrganization(
    organizationId: string,
  ): Promise<string[]>;
  /** Volunteers and managers only; admins are never listed. */
  abstract list(
    query: PageQuery & { role?: ListableRole },
  ): Promise<Page<UserListItem>>;
}
