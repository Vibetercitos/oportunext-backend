import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import type { Actor } from '../../../../../shared/domain/actor.js';
import {
  CurrentActor,
  Public,
  RateLimit,
} from '../../../../../shared/security/decorators.js';
import type {
  SessionTokens,
  SessionUser,
} from '../../../application/session-user.js';
import { GetCurrentSession } from '../../../application/use-cases/get-current-session.use-case.js';
import {
  Login,
  type LoginResult,
} from '../../../application/use-cases/login.use-case.js';
import { Logout } from '../../../application/use-cases/logout.use-case.js';
import { RefreshSession } from '../../../application/use-cases/refresh-session.use-case.js';
import { RenameOwnAccount } from '../../../application/use-cases/rename-own-account.use-case.js';
import { RegisterVolunteer } from '../../../application/use-cases/register-volunteer.use-case.js';
import { RequestPasswordReset } from '../../../application/use-cases/request-password-reset.use-case.js';
import { ResetPassword } from '../../../application/use-cases/reset-password.use-case.js';
import { SetInitialPassword } from '../../../application/use-cases/set-initial-password.use-case.js';
import { VerifyLink } from '../../../application/use-cases/verify-link.use-case.js';
import {
  type ForgotPasswordBody,
  forgotPasswordSchema,
  type LoginBody,
  loginSchema,
  type PasswordFromLinkBody,
  passwordFromLinkSchema,
  type RefreshTokenBody,
  refreshTokenSchema,
  type RegisterBody,
  registerSchema,
  type RenameAccountBody,
  renameAccountSchema,
  type VerifyLinkBody,
  verifyLinkSchema,
} from './identity.schemas.js';

/** Every /auth endpoint is public except GET and PATCH /auth/me. */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerVolunteer: RegisterVolunteer,
    private readonly login: Login,
    private readonly refreshSession: RefreshSession,
    private readonly logout: Logout,
    private readonly getCurrentSession: GetCurrentSession,
    private readonly verifyLink: VerifyLink,
    private readonly setInitialPassword: SetInitialPassword,
    private readonly requestPasswordReset: RequestPasswordReset,
    private readonly resetPassword: ResetPassword,
    private readonly renameOwnAccount: RenameOwnAccount,
  ) {}

  @Public()
  @RateLimit('register')
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body({ schema: registerSchema }) body: RegisterBody,
  ): Promise<void> {
    await this.registerVolunteer.execute(body);
  }

  @Public()
  @RateLimit('login')
  @Post('login')
  @HttpCode(HttpStatus.OK)
  signIn(@Body({ schema: loginSchema }) body: LoginBody): Promise<LoginResult> {
    return this.login.execute(body);
  }

  @Public()
  @RateLimit('refresh')
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(
    @Body({ schema: refreshTokenSchema }) body: RefreshTokenBody,
  ): Promise<SessionTokens> {
    return this.refreshSession.execute(body);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Body({ schema: refreshTokenSchema }) body: RefreshTokenBody,
  ): Promise<void> {
    await this.logout.execute(body);
  }

  @Get('me')
  me(@CurrentActor() actor: Actor): Promise<SessionUser> {
    return this.getCurrentSession.execute(actor);
  }

  @Patch('me')
  rename(
    @CurrentActor() actor: Actor,
    @Body({ schema: renameAccountSchema }) body: RenameAccountBody,
  ): Promise<SessionUser> {
    return this.renameOwnAccount.execute(actor, body);
  }

  @Public()
  @RateLimit('passwordLink')
  @Post('verify-link')
  @HttpCode(HttpStatus.NO_CONTENT)
  async checkLink(
    @Body({ schema: verifyLinkSchema }) body: VerifyLinkBody,
  ): Promise<void> {
    await this.verifyLink.execute(body);
  }

  @Public()
  @RateLimit('passwordLink')
  @Post('set-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setPassword(
    @Body({ schema: passwordFromLinkSchema }) body: PasswordFromLinkBody,
  ): Promise<void> {
    await this.setInitialPassword.execute(body);
  }

  @Public()
  @RateLimit('forgotPassword')
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(
    @Body({ schema: forgotPasswordSchema }) body: ForgotPasswordBody,
  ): Promise<void> {
    await this.requestPasswordReset.execute(body);
  }

  @Public()
  @RateLimit('passwordLink')
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reset(
    @Body({ schema: passwordFromLinkSchema }) body: PasswordFromLinkBody,
  ): Promise<void> {
    await this.resetPassword.execute(body);
  }
}
