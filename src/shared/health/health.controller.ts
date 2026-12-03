import { Controller, Get } from '@nestjs/common';
import { Public, SkipRateLimit } from '../security/decorators.js';

/** Service status endpoint used by Railway. */
@Controller('health')
export class HealthController {
  @Public()
  @SkipRateLimit()
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
