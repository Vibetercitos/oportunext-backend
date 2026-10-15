import { describe, expect, it } from 'vitest';
import { NotificationMailPort } from './ports/notification-mail.port.js';
import { NotificationRepositoryPort, type StatusNotification } from './ports/notification-repository.port.js';
import { ProcessStatusNotification } from './process-status-notification.js';

class MemoryRepository extends NotificationRepositoryPort {
  claimed = new Set<string>();
  sent = new Set<string>();
  failed = new Set<string>();
  event: StatusNotification = { id: crypto.randomUUID(), applicationId: crypto.randomUUID(), volunteerId: crypto.randomUUID(), newStatus: 'in_review', changedAt: new Date() };
  async findEvent(id: string) { return id === this.event.id ? this.event : null; }
  async findVolunteerEmail() { return 'ana@correo.com'; }
  async claim(key: string) { if (this.claimed.has(key)) return false; this.claimed.add(key); return true; }
  async markSent(key: string) { this.sent.add(key); }
  async markFailed(key: string) { this.failed.add(key); }
}

class MemoryMail extends NotificationMailPort {
  calls: Array<{ to: string; status: string; messageId: string }> = [];
  fail = false;
  async sendStatusChanged(to: string, status: string, messageId: string) {
    this.calls.push({ to, status, messageId });
    if (this.fail) throw new Error('SMTP unavailable');
  }
}

describe('procesar notificación de postulación', () => {
  it('envía una vez aunque el job se procese dos veces', async () => {
    const repository = new MemoryRepository();
    const mail = new MemoryMail();
    const process = new ProcessStatusNotification(repository, mail);
    expect(await process.execute(repository.event.id)).toBe('sent');
    expect(await process.execute(repository.event.id)).toBe('duplicate');
    expect(mail.calls).toHaveLength(1);
    expect(mail.calls[0]).toMatchObject({ to: 'ana@correo.com', status: 'in_review' });
    expect(repository.sent.size).toBe(1);
  });

  it('no repite un envío cuya respuesta SMTP fue incierta', async () => {
    const repository = new MemoryRepository();
    const mail = new MemoryMail();
    mail.fail = true;
    const process = new ProcessStatusNotification(repository, mail);
    await expect(process.execute(repository.event.id)).rejects.toThrow('SMTP unavailable');
    expect(await process.execute(repository.event.id)).toBe('duplicate');
    expect(mail.calls).toHaveLength(1);
    expect(repository.failed.size).toBe(1);
  });
});
