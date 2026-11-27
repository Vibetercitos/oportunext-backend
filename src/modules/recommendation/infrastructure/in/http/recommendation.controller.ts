import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import { GetRecommendations } from '../../../application/get-recommendations.use-case.js';
import { MarkRecommendationClicked } from '../../../application/mark-recommendation-clicked.use-case.js';

const recommendationIdSchema = z.uuid();

@Controller('recommendations')
export class RecommendationController {
  constructor(
    @Inject(GetRecommendations) private readonly getRecommendations: GetRecommendations,
    @Inject(MarkRecommendationClicked) private readonly markClicked: MarkRecommendationClicked,
  ) {}

  @Get()
  @Roles('volunteer')
  recommend(@CurrentActor() actor: Actor) {
    return this.getRecommendations.execute(actor);
  }

  @Post(':id/click')
  @Roles('volunteer')
  @HttpCode(HttpStatus.NO_CONTENT)
  async click(@Param('id', { schema: recommendationIdSchema }) id: string, @CurrentActor() actor: Actor): Promise<void> {
    await this.markClicked.execute(actor, id);
  }
}
