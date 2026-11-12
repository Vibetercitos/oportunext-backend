import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import { CreateReport, ListPendingReports, ResolveReport } from '../../../application/use-cases/report.use-cases.js';
import { REPORT_REASONS } from '../../../domain/report.js';

const idSchema = z.uuid();
const createSchema = z.object({ reason: z.enum(REPORT_REASONS), comment: z.string().trim().max(1000).optional() });
const resolveSchema = z.object({ decision: z.enum(['dismiss', 'uphold']), reason: z.string().trim().min(1).max(500) });

@Roles('volunteer')
@Controller('opportunities/:id/reports')
export class VolunteerReportsController {
  constructor(private readonly createReport: CreateReport) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Param('id', { schema: idSchema }) opportunityId: string, @CurrentActor() actor: Actor, @Body({ schema: createSchema }) body: z.infer<typeof createSchema>) {
    return this.createReport.execute({ opportunityId, volunteerId: actor.userId, ...body });
  }
}

@Roles('admin')
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly listPending: ListPendingReports, private readonly resolveReport: ResolveReport) {}

  @Get()
  list() { return this.listPending.execute(); }

  @Patch(':id/resolve')
  resolve(@Param('id', { schema: idSchema }) reportId: string, @CurrentActor() actor: Actor, @Body({ schema: resolveSchema }) body: z.infer<typeof resolveSchema>) {
    return this.resolveReport.execute({ reportId, adminId: actor.userId, ...body });
  }
}
