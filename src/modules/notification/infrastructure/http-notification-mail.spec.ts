import { BrevoSendError } from '../../../shared/infrastructure/brevo.js';
import type { HttpMailClient, MailMessage } from '../../../shared/infrastructure/http-mail.js';
import { HttpNotificationMail } from './http-notification-mail.js';

describe('HttpNotificationMail', () => {
  it('envía el aviso con el estado en español, sin cabeceras que el proveedor rechace', async () => {
    const sent: MailMessage[] = [];
    const client = { send: async (m: MailMessage) => { sent.push(m); } } as HttpMailClient;

    await new HttpNotificationMail(client).sendStatusChanged('ana@correo.com', 'accepted', '<abc@oportunext.pe>');

    expect(sent).toEqual([
      {
        to: 'ana@correo.com',
        subject: 'Tu postulación cambió de estado en OportuNext',
        text: 'Tu postulación ahora está aceptada. Ingresa a OportuNext para ver los detalles.',
      },
    ]);
  });

  it('si el proveedor rechaza el envío, falla para que el worker reintente', async () => {
    const client = { send: async () => { throw new BrevoSendError(429); } } as HttpMailClient;

    await expect(
      new HttpNotificationMail(client).sendStatusChanged('ana@correo.com', 'in_review', '<k@oportunext.pe>'),
    ).rejects.toMatchObject({ status: 429 });
  });
});
