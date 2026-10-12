import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { ApplyUseCase } from '../../../application/use-cases/apply.use-case.js';
import { ListOwnApplicationsUseCase } from '../../../application/use-cases/list-own-applications.use-case.js';
import { WithdrawApplicationUseCase } from '../../../application/use-cases/withdraw-application.use-case.js';
import { ListApplicantsUseCase } from '../../../application/use-cases/list-applicants.use-case.js';
import { ChangeApplicationStatusUseCase } from '../../../application/use-cases/change-application-status.use-case.js';
import { ChangeStatusSchema, type ChangeStatusDto } from './application.schemas.js';
import type { Application } from '../../../domain/application.js';
import type { ApplicantWithProfileView } from '../../../application/use-cases/list-applicants.use-case.js';

@Controller()
export class ApplicationController {
  constructor(
    @Inject(ApplyUseCase) private readonly applyUseCase: ApplyUseCase,
    @Inject(ListOwnApplicationsUseCase)
    private readonly listOwnUseCase: ListOwnApplicationsUseCase,
    @Inject(WithdrawApplicationUseCase)
    private readonly withdrawUseCase: WithdrawApplicationUseCase,
    @Inject(ListApplicantsUseCase)
    private readonly listApplicantsUseCase: ListApplicantsUseCase,
    @Inject(ChangeApplicationStatusUseCase)
    private readonly changeStatusUseCase: ChangeApplicationStatusUseCase,
  ) {}

  @Post('convocatorias/:id/postulaciones')
  @Roles('volunteer')
  @HttpCode(HttpStatus.CREATED)
  async apply(
    @Param('id') opportunityId: string,
    @CurrentActor() actor: Actor,
  ) {
    const application = await this.applyUseCase.execute({
      opportunityId,
      volunteerUserId: actor.userId,
    });
    return {
      id: application.id,
      opportunityId: application.opportunityId,
      volunteerId: application.volunteerId,
      status: application.status,
      createdAt: application.createdAt,
    };
  }

  @Get('postulaciones/mias')
  @Roles('volunteer')
  async listOwn(
    @CurrentActor() actor: Actor,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const result = await this.listOwnUseCase.execute({
      volunteerUserId: actor.userId,
      page: page ? Number.parseInt(page, 10) : 1,
      pageSize: pageSize ? Number.parseInt(pageSize, 10) : 20,
    });

    return {
      items: result.items.map((app: Application) => ({
        id: app.id,
        opportunityId: app.opportunityId,
        status: app.status,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
      })),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    };
  }

  @Patch('postulaciones/:id/retirar')
  @Roles('volunteer')
  async withdraw(
    @Param('id') applicationId: string,
    @CurrentActor() actor: Actor,
  ) {
    const application = await this.withdrawUseCase.execute({
      applicationId,
      volunteerUserId: actor.userId,
    });

    return {
      id: application.id,
      opportunityId: application.opportunityId,
      status: application.status,
      updatedAt: application.updatedAt,
    };
  }

  @Get('convocatorias/:id/postulantes')
  @Roles('manager')
  async listApplicants(
    @Param('id') opportunityId: string,
    @CurrentActor() actor: Actor,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const result = await this.listApplicantsUseCase.execute({
      opportunityId,
      managerUserId: actor.userId,
      managerOrgId: actor.orgId ?? '',
      page: page ? Number.parseInt(page, 10) : 1,
      pageSize: pageSize ? Number.parseInt(pageSize, 10) : 20,
    });

    return {
      items: result.items.map((item: ApplicantWithProfileView) => ({
        application: {
          id: item.application.id,
          status: item.application.status,
          createdAt: item.application.createdAt,
        },
        profile: item.profile,
      })),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    };
  }

  @Patch('postulaciones/:id/estado')
  @Roles('manager')
  async changeStatus(
    @Param('id') applicationId: string,
    @CurrentActor() actor: Actor,
    @Body() body: ChangeStatusDto,
  ) {
    const parsed = ChangeStatusSchema.parse(body);
    const application = await this.changeStatusUseCase.execute({
      applicationId,
      managerUserId: actor.userId,
      managerOrgId: actor.orgId ?? '',
      newStatus: parsed.status,
    });

    return {
      id: application.id,
      opportunityId: application.opportunityId,
      status: application.status,
      updatedAt: application.updatedAt,
    };
  }
}
