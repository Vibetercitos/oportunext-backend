import { describe, expect, it } from 'vitest';
import { NotificacionEnviada } from '../../domain/notification.js';
import { NotificationRepositoryPort } from '../ports/notification.repository.port.js';
import { UserEmailLookupPort } from '../ports/user-email-lookup.port.js';
import { MailSenderPort } from '../../../identity/application/ports/mail-sender.port.js';
import { ProcessStatusChangeNotificationUseCase } from './process-status-change-notification.use-case.js';

class MemoryNotificationRepository extends NotificationRepositoryPort {
  private readonly keys = new Set<string>();

  async tryInsert(notificacion: NotificacionEnviada): Promise<boolean> {
    if (this.keys.has(notificacion.idempotencyKey)) {
      return false;
    }
    this.keys.add(notificacion.idempotencyKey);
    return true;
  }
}

class FakeUserEmailLookup extends UserEmailLookupPort {
  async findEmailByUserId(userId: string): Promise<string | null> {
    return userId === 'vol1' ? 'voluntario@correo.com' : null;
  }
}

class FakeMailSender extends MailSenderPort {
  readonly sent: Array<{ to: string; subject: string; text: string }> = [];

  async sendSetPasswordLink(): Promise<void> {}
  async sendPasswordResetLink(): Promise<void> {}

  async sendNotificationEmail(
    to: string,
    subject: string,
    text: string,
  ): Promise<void> {
    this.sent.push({ to, subject, text });
  }
}

describe('ProcessStatusChangeNotificationUseCase', () => {
  it('envía correo en el primer intento', async () => {
    const repo = new MemoryNotificationRepository();
    const emailLookup = new FakeUserEmailLookup();
    const mailer = new FakeMailSender();
    const useCase = new ProcessStatusChangeNotificationUseCase(
      repo,
      emailLookup,
      mailer,
    );

    const result = await useCase.execute({
      applicationId: 'app1',
      opportunityId: 'opp1',
      volunteerId: 'vol1',
      newStatus: 'accepted',
    });

    expect(result).toBe(true);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe('voluntario@correo.com');
    expect(mailer.sent[0].text).toContain('aceptada');
  });

  it('no reenvía correo si el intento se duplica (idempotencia)', async () => {
    const repo = new MemoryNotificationRepository();
    const emailLookup = new FakeUserEmailLookup();
    const mailer = new FakeMailSender();
    const useCase = new ProcessStatusChangeNotificationUseCase(
      repo,
      emailLookup,
      mailer,
    );

    // Primer intento
    await useCase.execute({
      applicationId: 'app1',
      opportunityId: 'opp1',
      volunteerId: 'vol1',
      newStatus: 'accepted',
    });

    // Reintento idéntico
    const secondResult = await useCase.execute({
      applicationId: 'app1',
      opportunityId: 'opp1',
      volunteerId: 'vol1',
      newStatus: 'accepted',
    });

    expect(secondResult).toBe(false);
    expect(mailer.sent).toHaveLength(1); // Mantiene exactamente 1 solo envío
  });
});
