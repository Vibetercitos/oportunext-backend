import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Queue, QueueEvents, Worker } from 'bullmq';
import { DataSource } from 'typeorm';
import { ApplicationCountPort } from '../src/modules/application/application/ports/application-count.port.js';
import { EventEmitterPort, type ApplicationStatusChangedEvent } from '../src/modules/application/application/ports/event-emitter.port.js';
import { OpportunityPort, type OpportunitySnapshot } from '../src/modules/application/application/ports/opportunity.port.js';
import { EventEmitterAdapter } from '../src/modules/application/infrastructure/out/adapters/event-emitter.adapter.js';
import { ProcessStatusNotification } from '../src/modules/notification/application/process-status-notification.js';
import { NotificationMailPort } from '../src/modules/notification/application/ports/notification-mail.port.js';
import { dispatchPending, redisConnection, NOTIFICATION_QUEUE } from '../src/modules/notification/infrastructure/notification-worker.js';
import { TypeOrmNotificationRepository } from '../src/modules/notification/infrastructure/typeorm-notification.repository.js';
import { bearer, createIdentityTestApp, createManager, login, register, seedAdmin, type IdentityTestApp, type Session } from './support/identity.js';

class FakeOpportunities extends OpportunityPort {
  items = new Map<string, OpportunitySnapshot>();
  async findById(id: string) { return this.items.get(id) ?? null; }
  async findByIds(ids: string[]) { return ids.flatMap((id) => { const item = this.items.get(id); return item ? [item] : []; }); }
}

const opportunities = new FakeOpportunities();
let t: IdentityTestApp;

/** Complete profile without a profile photo: the photo is optional for applying. */
async function completeVolunteerProfile(session: Session) {
  const saved = await t.http().put('/perfil').set('Authorization', bearer(session)).send({
    firstName: 'Ana', lastName: 'Torres', documentType: 'dni', documentNumber: '12345678',
    birthDate: '1998-04-12', department: 'Lima', province: 'Lima', district: 'Miraflores',
    skills: [{ label: 'Tutoría', source: 'catalog' }], interests: ['educacion'],
    experience: 'Experiencia en voluntariado', bio: 'Me gusta enseñar', availability: 'weekends',
  }).expect(200);
  expect(saved.body).toMatchObject({ isComplete: true, profilePhotoUrl: null });
}

async function setupActors() {
  await seedAdmin(t);
  const admin = await login(t, 'admin@oportunext.pe', 'Admin-contrasena1!');
  const organization = await createManager(t, admin, 'manager@correo.com');
  const manager = await login(t, 'manager@correo.com');
  await register(t, 'volunteer@correo.com').expect(201);
  const volunteer = await login(t, 'volunteer@correo.com');
  await completeVolunteerProfile(volunteer);
  const opportunityId = crypto.randomUUID();
  // The snapshot comes from the fake port; the row only satisfies the foreign key.
  await t.app.get(DataSource).query(
    "INSERT INTO opportunities (id, organization_id, created_by, status, title, created_at, updated_at) VALUES ($1, $2, $3, 'published', 'Taller de lectura', now(), now())",
    [opportunityId, organization.id, organization.managers[0].id],
  );
  opportunities.items.set(opportunityId, {
    id: opportunityId, organizationId: organization.id, status: 'published',
    acceptsApplications: true, organizationIsActive: true,
    title: 'Taller de lectura', organizationName: 'Techo Perú', category: 'education',
  });
  return { admin, manager, volunteer, opportunityId };
}

describe('application API', () => {
  beforeAll(async () => { t = await createIdentityTestApp({ opportunity: opportunities }); });
  beforeEach(async () => { await t.reset(); opportunities.items.clear(); });
  afterAll(async () => { await t.app.close(); });

  it('rejects unknown opportunities, applies once, lists summary and enforces manager ownership', async () => {
    const { admin, manager, volunteer, opportunityId } = await setupActors();
    await t.http().post(`/opportunities/${crypto.randomUUID()}/applications`).set('Authorization', bearer(volunteer)).expect(404);
    const applied = await t.http().post(`/opportunities/${opportunityId}/applications`).set('Authorization', bearer(volunteer)).expect(201);
    await t.http().post(`/opportunities/${opportunityId}/applications`).set('Authorization', bearer(volunteer)).expect(409);
    const mine = await t.http().get('/applications/mine?filter=all').set('Authorization', bearer(volunteer)).expect(200);
    expect(mine.body.items[0].opportunity).toEqual({ title: 'Taller de lectura', organizationName: 'Techo Perú', category: 'education' });
    expect(mine.body.counts.active).toBe(1);
    const own = await t.http().get(`/opportunities/${opportunityId}/applications/mine`).set('Authorization', bearer(volunteer)).expect(200);
    expect(own.body.application.id).toBe(applied.body.id);
    const otherOrg = await createManager(t, admin, 'other@correo.com', 'Otra Org');
    expect(otherOrg.id).not.toBe(manager.user.organization && (manager.user.organization as { id: string }).id);
    const otherManager = await login(t, 'other@correo.com');
    await t.http().get(`/opportunities/${opportunityId}/applicants`).set('Authorization', bearer(otherManager)).expect(403);
    await t.http().patch(`/applications/${applied.body.id}/status`).set('Authorization', bearer(otherManager)).send({ status: 'in_review' }).expect(403);
    await t.http().get(`/applications/${applied.body.id}/cv-url`).set('Authorization', bearer(otherManager)).expect(403);
    await t.http().get(`/applications/${applied.body.id}/applicant`).set('Authorization', bearer(otherManager)).expect(403);
    const applicants = await t.http().get(`/opportunities/${opportunityId}/applicants`).set('Authorization', bearer(manager)).expect(200);
    expect(applicants.body.items).toHaveLength(1);
    expect(applicants.body.items[0].profile).not.toHaveProperty('cvDownloadUrl');
    const applicant = await t.http().get(`/applications/${applied.body.id}/applicant`).set('Authorization', bearer(manager)).expect(200);
    expect(applicant.body.profile).toMatchObject({ firstName: 'Ana', lastName: 'Torres' });
    expect(applicant.body.profile).not.toHaveProperty('cvDownloadUrl');
    const cvUpload = await t.http().post('/perfil/cv/upload-url').set('Authorization', bearer(volunteer)).send({ fileName: 'cv.pdf', contentType: 'application/pdf', sizeBytes: 1000 }).expect(201);
    await t.http().post('/perfil/cv/confirmar').set('Authorization', bearer(volunteer)).send({ key: cvUpload.body.key }).expect(201);
    const cv = await t.http().get(`/applications/${applied.body.id}/cv-url`).set('Authorization', bearer(manager)).expect(200);
    expect(cv.body.url).toContain('memory://read/');
    const audit = await t.http().get(`/admin/users/${volunteer.user.id}/audit`).set('Authorization', bearer(admin)).expect(200);
    expect(audit.body.items.map((item: { action: string }) => item.action)).toEqual(expect.arrayContaining(['profile.access_granted', 'cv.access_denied', 'cv.access_granted']));
    expect(JSON.stringify(audit.body)).not.toContain(cv.body.url);
    const emitted: ApplicationStatusChangedEvent[] = [];
    (t.app.get(EventEmitterPort) as EventEmitterAdapter).registerListener(async (event) => { emitted.push(event); });
    await t.http().patch(`/applications/${applied.body.id}/status`).set('Authorization', bearer(manager)).send({ status: 'in_review' }).expect(200);
    expect(emitted).toHaveLength(1);
    expect((await t.app.get(ApplicationCountPort).getCounts([opportunityId]))[0]).toEqual({ opportunityId, total: 1, pendingReview: 0 });
  });

  it('allows only one of two concurrent applications', async () => {
    const { volunteer, opportunityId } = await setupActors();
    const requests = await Promise.all([
      t.http().post(`/opportunities/${opportunityId}/applications`).set('Authorization', bearer(volunteer)),
      t.http().post(`/opportunities/${opportunityId}/applications`).set('Authorization', bearer(volunteer)),
    ]);
    expect(requests.map((result) => result.status).sort((left, right) => left - right)).toEqual([201, 409]);
  });

  it('retries an email whose delivery failed, and never resends one already sent', async () => {
    const { manager, volunteer, opportunityId } = await setupActors();
    const applied = await t.http().post(`/opportunities/${opportunityId}/applications`).set('Authorization', bearer(volunteer)).expect(201);
    await t.http().patch(`/applications/${applied.body.id}/status`).set('Authorization', bearer(manager)).send({ status: 'in_review' }).expect(200);
    const source = t.app.get(DataSource);
    const [row] = await source.query('SELECT id FROM notification_outbox WHERE application_id = $1', [applied.body.id]) as Array<{ id: string }>;

    let providerDown = true;
    const sent: string[] = [];
    class FlakyMail extends NotificationMailPort {
      async sendStatusChanged(_to: string, status: string) {
        if (providerDown) throw new Error('provider unavailable');
        sent.push(status);
      }
    }
    const processor = new ProcessStatusNotification(new TypeOrmNotificationRepository(source), new FlakyMail());

    await expect(processor.execute(row.id)).rejects.toThrow('provider unavailable');
    providerDown = false;
    expect(await processor.execute(row.id)).toBe('sent');
    expect(await processor.execute(row.id)).toBe('duplicate');
    expect(sent).toEqual(['in_review']);
  });

  it.skipIf(!process.env.REDIS_URL)('queues a status change and sends one email after a duplicate job', async () => {
    const { manager, volunteer, opportunityId } = await setupActors();
    const applied = await t.http().post(`/opportunities/${opportunityId}/applications`).set('Authorization', bearer(volunteer)).expect(201);
    await t.http().patch(`/applications/${applied.body.id}/status`).set('Authorization', bearer(manager)).send({ status: 'in_review' }).expect(200);
    const source = t.app.get(DataSource);
    const rows = await source.query('SELECT id, new_status FROM notification_outbox WHERE application_id = $1', [applied.body.id]) as Array<{ id: string; new_status: string }>;
    expect(rows).toHaveLength(1);
    expect(rows[0].new_status).toBe('in_review');
    // Simulate Redis losing a previously enqueued job before it was processed.
    await source.query("UPDATE notification_outbox SET enqueued_at = NOW() - INTERVAL '2 minutes' WHERE id = $1", [rows[0].id]);

    const sent: Array<{ to: string; status: string; messageId: string }> = [];
    class RecordingMail extends NotificationMailPort {
      async sendStatusChanged(to: string, status: string, messageId: string) { sent.push({ to, status, messageId }); }
    }
    const processor = new ProcessStatusNotification(new TypeOrmNotificationRepository(source), new RecordingMail());
    const connection = redisConnection(process.env.REDIS_URL!);
    const queue = new Queue(NOTIFICATION_QUEUE, { connection });
    const events = new QueueEvents(NOTIFICATION_QUEUE, { connection });
    let worker: Worker | undefined;
    try {
      await queue.obliterate({ force: true });
      await events.waitUntilReady();
      worker = new Worker(NOTIFICATION_QUEUE, async (job) => processor.execute(String(job.data.outboxId)), { connection });
      expect(await dispatchPending(queue, source)).toBe(1);
      const queued = await queue.getJob(rows[0].id);
      expect(queued).toBeDefined();
      const result = await queued!.waitUntilFinished(events);
      expect(result).toBe('sent');
      const repeated = await queue.add('status-changed', { outboxId: rows[0].id }, { jobId: crypto.randomUUID() });
      expect(await repeated.waitUntilFinished(events)).toBe('duplicate');
      expect(sent).toEqual([{ to: 'volunteer@correo.com', status: 'in_review', messageId: expect.stringMatching(/^<[a-f0-9]{64}@oportunext\.pe>$/) }]);
      expect(await dispatchPending(queue, source)).toBe(0);
    } finally {
      await worker?.close();
      await events.close();
      await queue.close();
    }
  }, 15000);
});
