import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, OptionalAuth, Roles } from '../../../../../shared/security/decorators.js';
import { GetMetricsReport, RecordOpportunityView, RecordOutboundClick } from '../../../application/metrics.use-cases.js';

const eventSchema = z.object({ eventId: z.uuid(), visitorId: z.uuid() });
const outboundSchema = z.object({ eventId: z.uuid() });
const rangeSchema = z.object({ from: z.iso.date(), to: z.iso.date() });
const idSchema = z.uuid();

@Controller('opportunities')
export class MetricsEventController {
  constructor(private readonly views: RecordOpportunityView, private readonly outbound: RecordOutboundClick) {}

  @OptionalAuth()
  @Post(':id/views')
  @HttpCode(HttpStatus.NO_CONTENT)
  async view(@Param('id', { schema: idSchema }) opportunityId: string,
    @Body({ schema: eventSchema }) body: z.infer<typeof eventSchema>): Promise<void> {
    await this.views.execute({ opportunityId, ...body });
  }

  @OptionalAuth()
  @Post(':id/outbound-clicks')
  @HttpCode(HttpStatus.NO_CONTENT)
  async outboundClick(@Param('id', { schema: idSchema }) opportunityId: string,
    @Body({ schema: outboundSchema }) body: z.infer<typeof outboundSchema>): Promise<void> {
    await this.outbound.execute({ opportunityId, ...body });
  }
}

@Controller('metrics')
export class MetricsReportController {
  constructor(private readonly reports: GetMetricsReport) {}

  @Get('organization')
  @Roles('manager')
  manager(@CurrentActor() actor: Actor, @Query({ schema: rangeSchema }) range: z.infer<typeof rangeSchema>) {
    return this.reports.forManager(actor, range);
  }

  @Get('admin')
  @Roles('admin')
  admin(@CurrentActor() actor: Actor, @Query({ schema: rangeSchema }) range: z.infer<typeof rangeSchema>) {
    return this.reports.forAdmin(actor, range, null);
  }

  @Get('admin/organizations/:id')
  @Roles('admin')
  adminOrganization(@CurrentActor() actor: Actor,
    @Param('id', { schema: idSchema }) id: string,
    @Query({ schema: rangeSchema }) range: z.infer<typeof rangeSchema>) {
    return this.reports.forAdmin(actor, range, id);
  }
}
