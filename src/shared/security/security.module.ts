import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import {
  ThrottlerModule,
  ThrottlerStorageService,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import type { Env } from '../config/env.js';
import { ACCESS_TOKEN_TTL_SECONDS } from './access-token.js';
import type { RateLimitPolicy } from './decorators.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import { RedisThrottlerStorage } from './redis-throttler.storage.js';
import { RolesGuard } from './roles.guard.js';

const seconds = (value: number) => value * 1000;
const RATE_LIMIT_STORAGE = Symbol('RATE_LIMIT_STORAGE');

@Module({
  providers: [{
    provide: RATE_LIMIT_STORAGE,
    inject: [ConfigService],
    useFactory: (config: ConfigService<Env, true>): ThrottlerStorage => {
      const url = config.get('REDIS_URL', { infer: true });
      return url ? new RedisThrottlerStorage(url) : new ThrottlerStorageService();
    },
  }],
  exports: [RATE_LIMIT_STORAGE],
})
class RateLimitStorageModule {}

/**
 * Global guards, in order: rate limit, authentication (private by default)
 * and roles. Exports JwtModule so identity can sign tokens with the same
 * secret and algorithm.
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [RateLimitStorageModule],
      inject: [ConfigService, RATE_LIMIT_STORAGE],
      useFactory: (config: ConfigService<Env, true>, storage: ThrottlerStorage) => {
        const policy = (
          name: RateLimitPolicy | 'general' | 'loginIp',
          limit: number,
          ttlSeconds: number,
        ) => ({ name, limit, ttl: seconds(ttlSeconds) });

        return {
          storage,
          throttlers: [
            policy('general', config.get('THROTTLE_GENERAL_LIMIT', { infer: true }), 60),
            policy('register', config.get('THROTTLE_REGISTER_LIMIT', { infer: true }), 3600),
            policy(
              'login',
              config.get('THROTTLE_LOGIN_LIMIT', { infer: true }),
              config.get('THROTTLE_LOGIN_TTL_SECONDS', { infer: true }),
            ),
            policy('loginIp', config.get('THROTTLE_LOGIN_IP_LIMIT', { infer: true }), 60),
            policy('refresh', config.get('THROTTLE_REFRESH_LIMIT', { infer: true }), 60),
            policy(
              'forgotPassword',
              config.get('THROTTLE_FORGOT_PASSWORD_LIMIT', { infer: true }),
              config.get('THROTTLE_FORGOT_PASSWORD_TTL_SECONDS', {
                infer: true,
              }),
            ),
            policy(
              'passwordLink',
              config.get('THROTTLE_PASSWORD_LINK_LIMIT', { infer: true }),
              config.get('THROTTLE_PASSWORD_LINK_TTL_SECONDS', { infer: true }),
            ),
            policy(
              'geocode',
              config.get('THROTTLE_GEOCODE_LIMIT', { infer: true }),
              config.get('THROTTLE_GEOCODE_TTL_SECONDS', { infer: true }),
            ),
          ],
        };
      },
    }),
  ],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [JwtModule],
})
export class SecurityModule {}
