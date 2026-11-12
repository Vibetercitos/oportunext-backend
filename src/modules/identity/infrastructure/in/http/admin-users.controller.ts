import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import type { UserListItem } from '../../../application/ports/user.repository.port.js';
import {
  ChangeUserStatus,
  type StatusChange,
} from '../../../application/use-cases/change-user-status.use-case.js';
import { ListUsers } from '../../../application/use-cases/list-users.use-case.js';
import { GetAdminUserOverview } from '../../../application/use-cases/get-admin-overview.use-cases.js';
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
    private readonly listUsers: ListUsers,
    private readonly changeUserStatus: ChangeUserStatus,
    private readonly getOverview: GetAdminUserOverview,
  ) {}

  @Get()
  list(
    @Query({ schema: listUsersQuerySchema }) query: ListUsersQuery,
  ): Promise<Page<UserListItem>> {
    return this.listUsers.execute(query);
  }

  @Get(':id/overview')
  overview(@Param('id', { schema: idSchema }) id: string) {
    return this.getOverview.execute(id);
  }

  @Patch(':id/status')
  changeStatus(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: statusSchema }) body: StatusBody,
    @CurrentActor() actor: Actor,
  ): Promise<StatusChange> {
    return this.changeUserStatus.execute({ id, isActive: body.isActive, actorId: actor.userId });
  }
}
