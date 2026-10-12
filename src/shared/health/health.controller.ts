import { Controller, Get } from '@nestjs/common';
import { Public } from '../security/decorators.js';

/** Service status endpoint used by Railway. */
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
