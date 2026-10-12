import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env.js';
import { ACCESS_TOKEN_TTL_SECONDS } from './access-token.js';
import type { RateLimitPolicy } from './decorators.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import { RolesGuard } from './roles.guard.js';

const seconds = (value: number) => value * 1000;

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
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const policy = (
          name: RateLimitPolicy,
          limit: number,
          ttlSeconds: number,
        ) => ({ name, limit, ttl: seconds(ttlSeconds) });

        return {
          throttlers: [
            policy(
              'login',
              config.get('THROTTLE_LOGIN_LIMIT', { infer: true }),
              config.get('THROTTLE_LOGIN_TTL_SECONDS', { infer: true }),
            ),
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
