import { Inject, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerException,
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerModuleOptions,
  type ThrottlerRequest,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { RATE_LIMIT_KEY, type RateLimitPolicy } from './decorators.js';

/**
 * Applies only the throttler named by @RateLimit(...) on the route; routes
 * without it are not limited. Attempts are counted per IP and, when the body
 * has an email, per IP and email.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  constructor(
    @Inject('THROTTLER:MODULE_OPTIONS') options: ThrottlerModuleOptions,
    @Inject(ThrottlerStorage) storageService: ThrottlerStorage,
    @Inject(Reflector) reflector: Reflector,
  ) {
    super(options, storageService, reflector);
  }

  protected override async shouldSkip(
    context: ExecutionContext,
  ): Promise<boolean> {
    return !this.policyOf(context);
  }

  protected override async handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    if (request.throttler.name !== this.policyOf(request.context)) return true;
    return super.handleRequest(request);
  }

  protected override async getTracker(
    req: Record<string, any>,
  ): Promise<string> {
    const ip = await super.getTracker(req);
    const email: unknown = req.body?.email;
    return typeof email === 'string' && email.trim()
      ? `${ip}:${email.trim().toLowerCase()}`
      : ip;
  }

  /** Named throttlers send `Retry-After-<name>`; the contract uses `Retry-After`. */
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const { res } = this.getRequestResponse(context);
    this.setResponseHeader(res, 'Retry-After', detail.timeToBlockExpire);
    throw new ThrottlerException();
  }

  private policyOf(context: ExecutionContext): RateLimitPolicy | undefined {
    return this.reflector.getAllAndOverride<RateLimitPolicy | undefined>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
  }
}
