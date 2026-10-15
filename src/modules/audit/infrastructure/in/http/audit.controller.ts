import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { Roles } from '../../../../../shared/security/decorators.js';
import { AuditLogPort } from '../../../application/ports/audit-log.port.js';

const idSchema = z.uuid();
const querySchema = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20) });

@Roles('admin')
@Controller('admin/users')
export class AuditController {
  constructor(@Inject(AuditLogPort) private readonly audit: AuditLogPort) {}

  @Get(':id/audit')
  listForUser(@Param('id', { schema: idSchema }) id: string, @Query({ schema: querySchema }) query: z.infer<typeof querySchema>) {
    return this.audit.listForUser(id, query.page, query.pageSize);
  }
}
