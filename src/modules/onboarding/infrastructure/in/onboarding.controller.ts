import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import type { Actor } from '../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../shared/security/decorators.js';
import { OnboardingGuide } from '../../application/onboarding-guide.js';
import { ONBOARDING_ACTIONS } from '../../domain/onboarding.js';

const actionSchema = z.strictObject({ action: z.enum(ONBOARDING_ACTIONS) });

@Controller('onboarding/me')
@Roles('volunteer', 'manager')
export class OnboardingController {
  constructor(private readonly guide: OnboardingGuide) {}

  @Get()
  get(@CurrentActor() actor: Actor) { return this.guide.get(actor); }

  @Post('actions')
  @HttpCode(200)
  act(@CurrentActor() actor: Actor, @Body({ schema: actionSchema }) body: z.infer<typeof actionSchema>) {
    return this.guide.act(actor, body.action);
  }
}
