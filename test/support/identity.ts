import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { MailSenderPort } from '../../src/modules/identity/application/ports/mail-sender.port.js';
import {
  FakeMailSender,
  type FixedClock,
} from '../../src/modules/identity/application/testing/in-memory-adapters.js';
import { Clock } from '../../src/shared/application/clock.port.js';
import { SeedFirstAdmin } from '../../src/modules/identity/application/use-cases/seed-first-admin.use-case.js';
import { OpportunityPort } from '../../src/modules/application/application/ports/opportunity.port.js';
import { createTestApp } from './create-test-app.js';
import { truncateIdentityTables } from './database.js';

export const CONSENT_VERSION = '2026-10';
export const PASSWORD = 'Contrasena-segura1!';
export const ADMIN = {
  email: 'admin@oportunext.pe',
  password: 'Admin-contrasena1!',
};

export interface IdentityTestApp {
  app: NestExpressApplication;
  mailer: FakeMailSender;
  http: () => ReturnType<typeof request>;
  reset: () => Promise<void>;
}

/** Full app with the mail sender replaced by one that records the links. */
export async function createIdentityTestApp(
  options: {
    clock?: FixedClock;
    opportunity?: OpportunityPort;
    /** Replaces more providers, e.g. the adapters of another module. */
    override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
  } = {},
): Promise<IdentityTestApp> {
  const mailer = new FakeMailSender();
  const app = await createTestApp({
    override: (builder) => {
      builder.overrideProvider(MailSenderPort).useValue(mailer);
      if (options.clock)
        builder.overrideProvider(Clock).useValue(options.clock);
      if (options.opportunity)
        builder.overrideProvider(OpportunityPort).useValue(options.opportunity);
      return options.override ? options.override(builder) : builder;
    },
  });
  return {
    app,
    mailer,
    http: () => request(app.getHttpServer()),
    reset: async () => {
      await truncateIdentityTables(app.get(DataSource));
      mailer.sent.length = 0;
    },
  };
}

export async function seedAdmin(t: IdentityTestApp): Promise<void> {
  await t.app.get(SeedFirstAdmin).execute(ADMIN);
}

export function register(t: IdentityTestApp, email: string) {
  return t.http().post('/auth/register').send({
    firstName: 'Ana',
    lastName: 'Torres',
    email,
    password: PASSWORD,
    consentAccepted: true,
    consentVersion: CONSENT_VERSION,
  });
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; role: string; organization: unknown };
}

export async function login(
  t: IdentityTestApp,
  email: string,
  password = PASSWORD,
): Promise<Session> {
  const response = await t
    .http()
    .post('/auth/login')
    .send({ email, password })
    .expect(200);
  return response.body as Session;
}

export const bearer = (session: Session) => `Bearer ${session.accessToken}`;

/** Admin creates an organization; its manager defines the password. */
export async function createManager(
  t: IdentityTestApp,
  admin: Session,
  managerEmail: string,
  name = 'Techo Perú',
) {
  const created = await t
    .http()
    .post('/admin/organizations')
    .set('Authorization', bearer(admin))
    .send({ name, managerEmail, managerFirstName: 'Gestor', managerLastName: 'Pérez' })
    .expect(201);
  const token = t.mailer.lastTo(managerEmail)!.token;
  await t
    .http()
    .post('/auth/set-password')
    .send({ token, password: PASSWORD })
    .expect(204);
  return created.body as { id: string; managers: { id: string }[] };
}
