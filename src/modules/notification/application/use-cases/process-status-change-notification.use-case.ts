import { NotificacionEnviada } from '../../domain/notification.js';
import type { NotificationRepositoryPort } from '../ports/notification.repository.port.js';
import type { UserEmailLookupPort } from '../ports/user-email-lookup.port.js';
import type { MailSenderPort } from '../../../identity/application/ports/mail-sender.port.js';

export interface ProcessStatusChangeNotificationInput {
  applicationId: string;
  opportunityId: string;
  volunteerId: string;
  newStatus: string;
}

export class ProcessStatusChangeNotificationUseCase {
  constructor(
    private readonly notificationRepo: NotificationRepositoryPort,
    private readonly userEmailLookup: UserEmailLookupPort,
    private readonly mailSender: MailSenderPort,
  ) {}

  async execute(
    input: ProcessStatusChangeNotificationInput,
  ): Promise<boolean> {
    const notificacion = NotificacionEnviada.create({
      applicationId: input.applicationId,
      statusNotified: input.newStatus,
    });

    const inserted = await this.notificationRepo.tryInsert(notificacion);
    if (!inserted) {
      // Idempotency: Notification was already processed & sent for this status transition
      return false;
    }

    const email = await this.userEmailLookup.findEmailByUserId(input.volunteerId);
    if (!email) {
      return true;
    }

    const statusTextMap: Record<string, string> = {
      in_review: 'en revisión',
      accepted: 'aceptada',
      rejected: 'rechazada',
      withdrawn: 'retirada',
    };

    const readableStatus = statusTextMap[input.newStatus] ?? input.newStatus;

    await this.mailSender.sendNotificationEmail(
      email,
      'Actualización sobre tu postulación en OportuNext',
      `Hola, tu postulación a la convocatoria ha cambiado al estado: ${readableStatus}.`,
    );

    return true;
  }
}
