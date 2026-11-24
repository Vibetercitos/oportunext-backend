import { Controller, Get, Inject } from '@nestjs/common';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import { GetRecommendations } from '../../../application/get-recommendations.use-case.js';

@Controller('recommendations')
export class RecommendationController {
  constructor(@Inject(GetRecommendations) private readonly getRecommendations: GetRecommendations) {}

  @Get()
  @Roles('volunteer')
  recommend(@CurrentActor() actor: Actor) {
    return this.getRecommendations.execute(actor);
  }
}
