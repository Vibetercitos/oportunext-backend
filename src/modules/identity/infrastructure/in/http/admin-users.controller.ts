import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import { Roles } from '../../../../../shared/security/decorators.js';
import type { UserListItem } from '../../../application/ports/user.repository.port.js';
import {
  ChangeUserStatus,
  type StatusChange,
} from '../../../application/use-cases/change-user-status.use-case.js';
import { ListUsers } from '../../../application/use-cases/list-users.use-case.js';
import {
  idSchema,
  type ListUsersQuery,
  listUsersQuerySchema,
  type StatusBody,
  statusSchema,
} from './identity.schemas.js';

@Roles('admin')
@Controller('admin/users')
export class AdminUsersController {
  constructor(
    @Inject(ListUsers) private readonly listUsers: ListUsers,
    @Inject(ChangeUserStatus)
    private readonly changeUserStatus: ChangeUserStatus,
  ) {}

  @Get()
  list(
    @Query({ schema: listUsersQuerySchema }) query: ListUsersQuery,
  ): Promise<Page<UserListItem>> {
    return this.listUsers.execute(query);
  }

  @Patch(':id/status')
  changeStatus(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: statusSchema }) body: StatusBody,
  ): Promise<StatusChange> {
    return this.changeUserStatus.execute({ id, isActive: body.isActive });
  }
}
