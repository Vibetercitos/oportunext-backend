import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import type { OrganizationListItem } from '../../../application/ports/organization.repository.port.js';
import { ChangeOrganizationStatus } from '../../../application/use-cases/change-organization-status.use-case.js';
import type { StatusChange } from '../../../application/use-cases/change-user-status.use-case.js';
import {
  CreateOrganization,
  type CreatedOrganization,
} from '../../../application/use-cases/create-organization.use-case.js';
import { ListOrganizations } from '../../../application/use-cases/list-organizations.use-case.js';
import {
  type CreateOrganizationBody,
  createOrganizationSchema,
  idSchema,
  type ListOrganizationsQuery,
  listOrganizationsQuerySchema,
  type StatusBody,
  statusSchema,
} from './identity.schemas.js';

@Roles('admin')
@Controller('admin/organizations')
export class AdminOrganizationsController {
  constructor(
    private readonly createOrganization: CreateOrganization,
    private readonly listOrganizations: ListOrganizations,
    private readonly changeOrganizationStatus: ChangeOrganizationStatus,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body({ schema: createOrganizationSchema }) body: CreateOrganizationBody,
  ): Promise<CreatedOrganization> {
    return this.createOrganization.execute(body);
  }

  @Get()
  list(
    @Query({ schema: listOrganizationsQuerySchema })
    query: ListOrganizationsQuery,
  ): Promise<Page<OrganizationListItem>> {
    return this.listOrganizations.execute(query);
  }

  @Patch(':id/status')
  changeStatus(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: statusSchema }) body: StatusBody,
    @CurrentActor() actor: Actor,
  ): Promise<StatusChange> {
    return this.changeOrganizationStatus.execute({
      id,
      isActive: body.isActive,
      actorId: actor.userId,
    });
  }
}
