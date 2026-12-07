import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { ApplyUseCase } from '../../../application/use-cases/apply.use-case.js';
import { ListOwnApplicationsUseCase } from '../../../application/use-cases/list-own-applications.use-case.js';
import { WithdrawApplicationUseCase } from '../../../application/use-cases/withdraw-application.use-case.js';
import { ListApplicantsUseCase } from '../../../application/use-cases/list-applicants.use-case.js';
import { ChangeApplicationStatusUseCase } from '../../../application/use-cases/change-application-status.use-case.js';
import { GetApplicationCvUrlUseCase } from '../../../application/use-cases/get-application-cv-url.use-case.js';
import { FindOwnApplicationUseCase } from '../../../application/use-cases/find-own-application.use-case.js';
import { GetApplicantUseCase } from '../../../application/use-cases/get-applicant.use-case.js';
import { applicationIdSchema, applicationListQuerySchema, applySchema, changeStatusSchema, type ApplyBody, type ApplicationListQuery, type ChangeStatusBody } from './application.schemas.js';

@Controller()
export class ApplicationController {
  constructor(
    @Inject(ApplyUseCase) private readonly applyUseCase: ApplyUseCase,
    @Inject(ListOwnApplicationsUseCase) private readonly listOwnUseCase: ListOwnApplicationsUseCase,
    @Inject(WithdrawApplicationUseCase) private readonly withdrawUseCase: WithdrawApplicationUseCase,
    @Inject(ListApplicantsUseCase) private readonly listApplicantsUseCase: ListApplicantsUseCase,
    @Inject(ChangeApplicationStatusUseCase) private readonly changeStatusUseCase: ChangeApplicationStatusUseCase,
    @Inject(GetApplicationCvUrlUseCase) private readonly getCvUrlUseCase: GetApplicationCvUrlUseCase,
    @Inject(FindOwnApplicationUseCase) private readonly findOwnUseCase: FindOwnApplicationUseCase,
    @Inject(GetApplicantUseCase) private readonly getApplicantUseCase: GetApplicantUseCase,
  ) {}

  @Post('opportunities/:id/applications')
  @Roles('volunteer')
  @HttpCode(HttpStatus.CREATED)
  async apply(@Param('id', { schema: applicationIdSchema }) opportunityId: string, @CurrentActor() actor: Actor,
    @Body({ schema: applySchema }) body: ApplyBody) {
    const application = await this.applyUseCase.execute({ opportunityId, volunteerUserId: actor.userId, ...body });
    return { id: application.id, opportunityId: application.opportunityId, volunteerId: application.volunteerId, status: application.status, createdAt: application.createdAt };
  }

  @Get('applications/mine')
  @Roles('volunteer')
  async listOwn(@CurrentActor() actor: Actor, @Query({ schema: applicationListQuerySchema }) query: ApplicationListQuery) {
    const result = await this.listOwnUseCase.execute({ volunteerUserId: actor.userId, ...query });
    return { ...result, items: result.items.map(({ application, opportunity }) => ({
      id: application.id, opportunityId: application.opportunityId, status: application.status,
      createdAt: application.createdAt, updatedAt: application.updatedAt, opportunity,
    })) };
  }

  @Get('opportunities/:id/applications/mine')
  @Roles('volunteer')
  async findOwn(@Param('id', { schema: applicationIdSchema }) opportunityId: string, @CurrentActor() actor: Actor) {
    const application = await this.findOwnUseCase.execute(opportunityId, actor.userId);
    return { application: application ? { id: application.id, status: application.status } : null };
  }

  @Patch('applications/:id/withdraw')
  @Roles('volunteer')
  async withdraw(@Param('id', { schema: applicationIdSchema }) applicationId: string, @CurrentActor() actor: Actor) {
    const application = await this.withdrawUseCase.execute({ applicationId, volunteerUserId: actor.userId });
    return { id: application.id, opportunityId: application.opportunityId, status: application.status, updatedAt: application.updatedAt };
  }

  @Get('opportunities/:id/applicants')
  @Roles('manager')
  async listApplicants(@Param('id', { schema: applicationIdSchema }) opportunityId: string, @CurrentActor() actor: Actor, @Query({ schema: applicationListQuerySchema }) query: ApplicationListQuery) {
    const result = await this.listApplicantsUseCase.execute({ opportunityId, managerUserId: actor.userId, managerOrgId: actor.orgId ?? '', ...query });
    return { ...result, items: result.items.map(({ application, profile }) => ({
      application: { id: application.id, status: application.status, createdAt: application.createdAt }, profile,
    })) };
  }

  @Patch('applications/:id/status')
  @Roles('manager')
  async changeStatus(@Param('id', { schema: applicationIdSchema }) applicationId: string, @CurrentActor() actor: Actor, @Body({ schema: changeStatusSchema }) body: ChangeStatusBody) {
    const application = await this.changeStatusUseCase.execute({ applicationId, managerOrgId: actor.orgId ?? '', newStatus: body.status });
    return { id: application.id, opportunityId: application.opportunityId, status: application.status, updatedAt: application.updatedAt };
  }

  @Get('applications/:id/applicant')
  @Roles('manager')
  async getApplicant(@Param('id', { schema: applicationIdSchema }) applicationId: string, @CurrentActor() actor: Actor) {
    const { application, profile } = await this.getApplicantUseCase.execute({ applicationId, managerUserId: actor.userId, managerOrgId: actor.orgId ?? '' });
    return { application: { id: application.id, opportunityId: application.opportunityId, status: application.status, createdAt: application.createdAt, updatedAt: application.updatedAt }, profile };
  }

  @Get('applications/:id/cv-url')
  @Roles('manager')
  getCvUrl(@Param('id', { schema: applicationIdSchema }) applicationId: string, @CurrentActor() actor: Actor) {
    return this.getCvUrlUseCase.execute({ applicationId, managerUserId: actor.userId, managerOrgId: actor.orgId ?? '' });
  }
}
