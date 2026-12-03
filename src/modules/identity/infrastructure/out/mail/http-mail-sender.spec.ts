import { BrevoSendError } from '../../../../../shared/infrastructure/brevo.js';
import type { HttpMailClient, MailMessage } from '../../../../../shared/infrastructure/http-mail.js';
import { HttpMailSender } from './http-mail-sender.js';

function clientRecording(fail?: Error) {
  const sent: MailMessage[] = [];
  const client = {
    send: async (message: MailMessage) => {
      if (fail) throw fail;
      sent.push(message);
    },
  } as HttpMailClient;
  return { client, sent };
}

describe('HttpMailSender', () => {
  it('envía el enlace de recuperación con el token en el fragmento', async () => {
    const { client, sent } = clientRecording();
    const sender = new HttpMailSender(client, 'https://oportunext.test');

    await sender.sendPasswordResetLink('ana@correo.com', 'tok en');

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: 'ana@correo.com',
      subject: 'Recupera tu contraseña de OportuNext',
    });
    expect(sent[0].text).toContain('https://oportunext.test/reset-password#token=tok%20en');
    expect(sent[0].html).toContain('href="https://oportunext.test/reset-password#token=tok%20en"');
  });

  it('envía el enlace de primera contraseña del gestor', async () => {
    const { client, sent } = clientRecording();
    const sender = new HttpMailSender(client, 'https://oportunext.test/');

    await sender.sendSetPasswordLink('gestor@correo.com', 'abc');

    expect(sent[0].subject).toBe('Define tu contraseña de OportuNext');
    expect(sent[0].text).toContain('https://oportunext.test/set-password#token=abc');
  });

  it('si el proveedor rechaza el envío, propaga el error para que decida el caso de uso', async () => {
    const { client } = clientRecording(new BrevoSendError(401, 'unauthorized'));
    const sender = new HttpMailSender(client, 'https://oportunext.test');

    await expect(sender.sendPasswordResetLink('ana@correo.com', 't')).rejects.toBeInstanceOf(
      BrevoSendError,
    );
  });
});
