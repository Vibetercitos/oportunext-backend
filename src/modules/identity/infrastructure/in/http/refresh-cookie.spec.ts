import type { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import type { Env } from '../../../../../shared/config/env.js';
import { clearRefreshCookie, setRefreshCookie } from './refresh-cookie.js';

it('sets a host-only Secure HttpOnly cookie in production and clears it with the same path', () => {
  const config = {
    get: (key: string) => key === 'NODE_ENV' ? 'production' : 'https://oxtunity.com',
  } as ConfigService<Env, true>;
  const response = { cookie: vi.fn(), clearCookie: vi.fn() } as unknown as Response;

  setRefreshCookie(response, 'synthetic-token', config);
  expect(response.cookie).toHaveBeenCalledWith('__Host-oxt-refresh', 'synthetic-token', {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  clearRefreshCookie(response, config);
  expect(response.clearCookie).toHaveBeenCalledWith('__Host-oxt-refresh', {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/',
  });
});

it('uses Secure cookies in HTTPS development too', () => {
  const config = {
    get: (key: string) => key === 'NODE_ENV' ? 'development' : 'https://oportunext-frontend-dev.up.railway.app',
  } as ConfigService<Env, true>;
  const response = { cookie: vi.fn() } as unknown as Response;
  setRefreshCookie(response, 'synthetic-token', config);
  expect(response.cookie).toHaveBeenCalledWith('__Host-oxt-refresh', 'synthetic-token',
    expect.objectContaining({ secure: true, path: '/', httpOnly: true, sameSite: 'none' }));
});
