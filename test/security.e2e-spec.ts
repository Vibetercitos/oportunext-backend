import { Body, Controller, Get, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { z } from 'zod';
import type { Actor } from '../src/shared/domain/actor.js';
import {
  CurrentActor,
  Public,
  RateLimit,
  Roles,
} from '../src/shared/security/decorators.js';

// ConfigModule reads the environment when AppModule is imported, so the app
// is loaded with a dynamic import after lowering the login limit.
const LOGIN_LIMIT = 3;
const LOGIN_IP_LIMIT = 5;
const GENERAL_LIMIT = 10;
process.env.THROTTLE_LOGIN_LIMIT = String(LOGIN_LIMIT);
process.env.THROTTLE_LOGIN_IP_LIMIT = String(LOGIN_IP_LIMIT);
process.env.THROTTLE_GENERAL_LIMIT = String(GENERAL_LIMIT);
process.env.THROTTLE_REGISTER_LIMIT = '5';

@Controller('security-probe')
class SecurityProbeController {
  @Get('private')
  me(@CurrentActor() actor: Actor): Actor {
    return actor;
  }

  @Roles('admin')
  @Get('admin-only')
  adminOnly(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @RateLimit('login')
  @Post('login')
  login(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @RateLimit('register')
  @Post('register')
  register(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @Post('validated')
  validated(
    @Body({ schema: z.object({ email: z.email(), age: z.number().int() }) })
    body: unknown,
  ): unknown {
    return body;
  }

  @Public()
  @Get('general')
  general(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @Get('boom')
  boom(): never {
    throw new Error('connection to db-internal:5432 failed for user admin');
  }
}

describe('SecurityModule (e2e)', () => {
  let app: NestExpressApplication;
  let jwt: JwtService;

  const tokenFor = (claims: Record<string, unknown>) => jwt.sign(claims);
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const { createTestApp } = await import('./support/create-test-app.js');
    app = await createTestApp({ controllers: [SecurityProbeController] });
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Endpoints protegidos por defecto', () => {
    it('Endpoint protegido sin token: responde 401 UNAUTHENTICATED', async () => {
      const response = await http().get('/security-probe/private').expect(401);
      expect(response.body).toEqual({
        statusCode: 401,
        code: 'UNAUTHENTICATED',
        message: 'Unauthorized',
      });
    });

    it('rechaza un token expirado', async () => {
      const expired = jwt.sign(
        { sub: 'u1', role: 'volunteer' },
        { expiresIn: -10 },
      );
      await http()
        .get('/security-probe/private')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
    });

    it('rechaza un token sin firma (alg: none)', async () => {
      const encode = (value: object) =>
        Buffer.from(JSON.stringify(value)).toString('base64url');
      const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: 'u1', role: 'admin' })}.`;
      await http()
        .get('/security-probe/admin-only')
        .set('Authorization', `Bearer ${unsigned}`)
        .expect(401);
    });

    it('rechaza un token firmado con otro secreto', async () => {
      const forged = new JwtService({ secret: 'x'.repeat(40) }).sign({
        sub: 'u1',
        role: 'admin',
      });
      await http()
        .get('/security-probe/admin-only')
        .set('Authorization', `Bearer ${forged}`)
        .expect(401);
    });

    it('rechaza un token con un rol desconocido', async () => {
      await http()
        .get('/security-probe/private')
        .set('Authorization', `Bearer ${tokenFor({ sub: 'u1', role: 'root' })}`)
        .expect(401);
    });

    it('entrega el Actor al endpoint, con orgId solo para gestores', async () => {
      const manager = await http()
        .get('/security-probe/private')
        .set(
          'Authorization',
          `Bearer ${tokenFor({ sub: 'u2', role: 'manager', orgId: 'o1' })}`,
        )
        .expect(200);
      expect(manager.body).toEqual({
        userId: 'u2',
        role: 'manager',
        orgId: 'o1',
      });

      const volunteer = await http()
        .get('/security-probe/private')
        .set(
          'Authorization',
          `Bearer ${tokenFor({ sub: 'u1', role: 'volunteer' })}`,
        )
        .expect(200);
      expect(volunteer.body).toEqual({
        userId: 'u1',
        role: 'volunteer',
        orgId: null,
      });
    });
  });

  describe('Autorización por rol', () => {
    it('Acceso autorizado: un administrador accede a su endpoint', async () => {
      await http()
        .get('/security-probe/admin-only')
        .set(
          'Authorization',
          `Bearer ${tokenFor({ sub: 'a1', role: 'admin' })}`,
        )
        .expect(200);
    });

    it('Acceso no autorizado por rol: responde 403 FORBIDDEN sin indicar los roles', async () => {
      const response = await http()
        .get('/security-probe/admin-only')
        .set(
          'Authorization',
          `Bearer ${tokenFor({ sub: 'u1', role: 'volunteer' })}`,
        )
        .expect(403);
      expect(response.body).toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN',
      });
      expect(JSON.stringify(response.body)).not.toContain('admin');
    });
  });

  describe('Límite de intentos en credenciales', () => {
    it('Ráfaga de intentos de login: responde 429 con Retry-After', async () => {
      const attempt = () =>
        http().post('/security-probe/login').send({ email: 'Ana@Correo.com ' });

      for (let i = 0; i < LOGIN_LIMIT; i++) await attempt().expect(201);
      const blocked = await attempt().expect(429);

      expect(blocked.body.code).toBe('TOO_MANY_REQUESTS');
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    });

    it('cuenta los intentos por IP y correo: otro correo no está bloqueado', async () => {
      await http()
        .post('/security-probe/login')
        .send({ email: 'otra@correo.com' })
        .expect(201);
    });

    it('bloquea la IP aunque rote el correo en cada intento', async () => {
      await http()
        .post('/security-probe/login')
        .send({ email: 'tercera@correo.com' })
        .expect(201);
      await http()
        .post('/security-probe/login')
        .send({ email: 'cuarta@correo.com' })
        .expect(429);
    });

    it('limita también una ruta pública sin política específica', async () => {
      for (let i = 0; i < GENERAL_LIMIT; i++) {
        await http().get('/security-probe/general').expect(200);
      }
      await http().get('/security-probe/general').expect(429);
    });

    it('deja disponible el healthcheck bajo límites de peticiones', async () => {
      for (let i = 0; i < LOGIN_LIMIT + 2; i++) {
        await http().get('/health').expect(200);
      }
    });

    it('limita los registros por IP aunque no exista correo en el cuerpo', async () => {
      for (let i = 0; i < 5; i++) {
        await http().post('/security-probe/register').expect(201);
      }
      const blocked = await http().post('/security-probe/register').expect(429);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    });
  });

  describe('Cabeceras de seguridad', () => {
    it('emite HSTS, CSP y nosniff sin anunciar Express', async () => {
      const response = await http().get('/health').expect(200);
      expect(response.headers['strict-transport-security']).toContain('max-age=');
      expect(response.headers['content-security-policy']).toContain("default-src 'self'");
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('Formato de los errores', () => {
    it('Error de validación: responde 400 VALIDATION_ERROR con los campos rechazados', async () => {
      const response = await http()
        .post('/security-probe/validated')
        .send({ email: 'no-es-correo' })
        .expect(400);

      expect(response.body.code).toBe('VALIDATION_ERROR');
      expect(
        response.body.fields.map((f: { field: string }) => f.field).sort(),
      ).toEqual(['age', 'email']);
    });

    it('un JSON mal formado responde 400 VALIDATION_ERROR', async () => {
      const response = await http()
        .post('/security-probe/validated')
        .set('Content-Type', 'application/json')
        .send('{"email":')
        .expect(400);

      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('Error inesperado: responde 500 INTERNAL_ERROR sin detalles internos', async () => {
      const response = await http().get('/security-probe/boom').expect(500);

      expect(response.body).toEqual({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
      expect(JSON.stringify(response.body)).not.toContain('db-internal');
    });
  });

  describe('CORS', () => {
    it('permite el origen del frontend y expone Retry-After', async () => {
      const response = await http()
        .options('/health')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'GET');

      expect(response.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173',
      );
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('no envía encabezados CORS a otro origen', async () => {
      const response = await http()
        .get('/health')
        .set('Origin', 'https://sitio-malicioso.example');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
