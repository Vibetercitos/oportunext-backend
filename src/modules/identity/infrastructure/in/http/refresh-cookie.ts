import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { Env } from '../../../../../shared/config/env.js';
import { REFRESH_TOKEN_TTL_MS } from '../../../domain/refresh-token.js';

const COOKIE_MODE_HEADER = 'x-session-mode';

function secureCookie(config: ConfigService<Env, true>): boolean {
  return config.get('NODE_ENV', { infer: true }) === 'production' ||
    new URL(config.get('FRONTEND_URL', { infer: true })).protocol === 'https:';
}

function cookieName(config: ConfigService<Env, true>): string {
  return secureCookie(config)
    ? '__Host-oxt-refresh'
    : 'oxt-refresh';
}

function cookieOptions(config: ConfigService<Env, true>) {
  const secure = secureCookie(config);
  const frontendHost = new URL(config.get('FRONTEND_URL', { infer: true })).hostname;
  return {
    httpOnly: true,
    secure,
    // up.railway.app is a public suffix: separate Railway services are cross-site.
    sameSite: frontendHost.endsWith('.up.railway.app') ? 'none' as const : 'lax' as const,
    path: secure ? '/' : '/auth',
    maxAge: REFRESH_TOKEN_TTL_MS,
  };
}

export function isCookieMode(req: Request): boolean {
  return req.header(COOKIE_MODE_HEADER) === 'cookie';
}

/** A custom header plus exact Origin check protects cookie-auth POSTs from CSRF. */
export function requireTrustedOrigin(req: Request, config: ConfigService<Env, true>): void {
  const origin = req.header('Origin');
  if (origin !== new URL(config.get('FRONTEND_URL', { infer: true })).origin) {
    throw new ForbiddenException('Untrusted origin');
  }
}

export function refreshCookie(req: Request, config: ConfigService<Env, true>): string | null {
  const prefix = `${cookieName(config)}=`;
  const value = req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return value && value.length <= 200 ? value : null;
}

export function setRefreshCookie(res: Response, token: string, config: ConfigService<Env, true>): void {
  res.cookie(cookieName(config), token, cookieOptions(config));
}

export function clearRefreshCookie(res: Response, config: ConfigService<Env, true>): void {
  const { maxAge: _maxAge, ...options } = cookieOptions(config);
  res.clearCookie(cookieName(config), options);
}
