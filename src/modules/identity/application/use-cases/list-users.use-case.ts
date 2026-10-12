import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type {
  ListableRole,
  UserListItem,
  UserRepositoryPort,
} from '../ports/user.repository.port.js';

/** Volunteers and managers for the admin panel; admins are never listed. */
export class ListUsers {
  constructor(private readonly users: UserRepositoryPort) {}

  execute(
    query: PageQuery & { role?: ListableRole },
  ): Promise<Page<UserListItem>> {
    return this.users.list(query);
  }
}
