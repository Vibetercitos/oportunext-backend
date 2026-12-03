import { type ExecutionContext, Injectable } from '@nestjs/common';
import {
  ThrottlerException,
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerRequest,
} from '@nestjs/throttler';
import {
  RATE_LIMIT_KEY,
  SKIP_RATE_LIMIT_KEY,
  type RateLimitPolicy,
} from './decorators.js';

/**
 * Applies a general per-IP budget and a tighter budget on sensitive routes.
 * Login also has independent per-IP and per-IP/email budgets, preventing a
 * client from bypassing the latter by changing the email on every attempt.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override async shouldSkip(
    context: ExecutionContext,
  ): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ method: string }>();
    if (req.method === 'OPTIONS') return true;
    return (
      this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }

  protected override async handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    const policy = this.policyOf(request.context);
    const name = request.throttler.name;
    if (name !== 'general' && name !== policy && !(name === 'loginIp' && policy === 'login')) {
      return true;
    }
    return super.handleRequest({
      ...request,
      getTracker: async (req: Record<string, any>) => {
        const ip = await super.getTracker(req);
        if (name !== 'login') return ip;
        const email: unknown = req.body?.email;
        return typeof email === 'string' && email.trim()
          ? `${ip}:${email.trim().toLowerCase()}`
          : ip;
      },
    });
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
