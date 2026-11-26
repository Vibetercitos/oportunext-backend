import { BrevoSendError, type BrevoClient, type BrevoMessage } from '../../../shared/infrastructure/brevo.js';
import { BrevoNotificationMail } from './brevo-notification-mail.js';

describe('BrevoNotificationMail', () => {
  it('envía el aviso con el estado en español, sin cabeceras que Brevo rechace', async () => {
    const sent: BrevoMessage[] = [];
    const client = { send: async (m: BrevoMessage) => { sent.push(m); } } as unknown as BrevoClient;

    await new BrevoNotificationMail(client).sendStatusChanged('ana@correo.com', 'accepted', '<abc@oportunext.pe>');

    expect(sent).toEqual([
      {
        to: 'ana@correo.com',
        subject: 'Tu postulación cambió de estado en OportuNext',
        text: 'Tu postulación ahora está aceptada. Ingresa a OportuNext para ver los detalles.',
      },
    ]);
  });

  it('si Brevo rechaza el envío, falla para que el worker reintente', async () => {
    const client = { send: async () => { throw new BrevoSendError(429); } } as unknown as BrevoClient;

    await expect(
      new BrevoNotificationMail(client).sendStatusChanged('ana@correo.com', 'in_review', '<k@oportunext.pe>'),
    ).rejects.toMatchObject({ status: 429 });
  });
});
