import { BREVO_SEND_URL, BrevoClient, BrevoSendError } from './brevo.js';
import { parseMailbox } from './http-mail.js';

function fetchReturning(status: number, body: unknown = {}) {
  return vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(body), { status }),
  );
}

describe('parseMailbox', () => {
  it('separa nombre y correo, y acepta solo un correo', () => {
    expect(parseMailbox('OportuNext <hola@correo.com>')).toEqual({
      name: 'OportuNext',
      email: 'hola@correo.com',
    });
    expect(parseMailbox('"Oportu Next" <hola@correo.com>')).toEqual({
      name: 'Oportu Next',
      email: 'hola@correo.com',
    });
    expect(parseMailbox('hola@correo.com')).toEqual({ email: 'hola@correo.com' });
    expect(parseMailbox('<hola@correo.com>')).toEqual({ email: 'hola@correo.com' });
  });
});

describe('BrevoClient', () => {
  it('envía el correo a la API de Brevo con la clave y el remitente', async () => {
    const fetchImpl = fetchReturning(201, { messageId: '<x@smtp-relay>' });
    const client = new BrevoClient(
      'xkeysib-test',
      'OportuNext <hola@correo.com>',
      fetchImpl as unknown as typeof fetch,
    );

    await client.send({
      to: 'ana@correo.com',
      subject: 'Asunto',
      text: 'Texto',
      html: '<p>Texto</p>',
      headers: { idempotencyKey: 'k1' },
    });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(BREVO_SEND_URL);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'api-key': 'xkeysib-test' });
    expect(JSON.parse(String(init?.body))).toEqual({
      sender: { name: 'OportuNext', email: 'hola@correo.com' },
      to: [{ email: 'ana@correo.com' }],
      subject: 'Asunto',
      textContent: 'Texto',
      htmlContent: '<p>Texto</p>',
      headers: { idempotencyKey: 'k1' },
    });
  });

  it('un rechazo de Brevo lanza un error con el estado y el código, sin el destinatario', async () => {
    const client = new BrevoClient(
      'xkeysib-test',
      'hola@correo.com',
      fetchReturning(401, { code: 'unauthorized', message: 'Key not found' }) as unknown as typeof fetch,
    );

    const error = await client
      .send({ to: 'ana@correo.com', subject: 'A', text: 'B' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BrevoSendError);
    expect(error).toMatchObject({ status: 401, code: 'unauthorized' });
    expect(String((error as Error).message)).not.toContain('ana@correo.com');
  });

  it('el límite de envíos también se informa como error, para que se reintente', async () => {
    const client = new BrevoClient(
      'xkeysib-test',
      'hola@correo.com',
      fetchReturning(429, 'not json') as unknown as typeof fetch,
    );

    await expect(
      client.send({ to: 'ana@correo.com', subject: 'A', text: 'B' }),
    ).rejects.toMatchObject({ status: 429 });
  });
});
