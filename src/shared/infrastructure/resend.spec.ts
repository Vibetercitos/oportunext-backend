import { RESEND_SEND_URL, ResendClient, ResendSendError } from './resend.js';

function fetchReturning(status: number, body: unknown = {}) {
  return vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(body), { status }),
  );
}

describe('ResendClient', () => {
  it('envía el correo a la API de Resend con la clave, el remitente y la respuesta', async () => {
    const fetchImpl = fetchReturning(200, { id: 'abc' });
    const client = new ResendClient(
      're_test',
      '"Oxtunity" <no-reply@oxtunity.com>',
      'soporte@oxtunity.com',
      fetchImpl as unknown as typeof fetch,
    );

    await client.send({
      to: 'ana@correo.com',
      subject: 'Asunto',
      text: 'Texto',
      html: '<p>Texto</p>',
    });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(RESEND_SEND_URL);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ authorization: 'Bearer re_test' });
    expect(JSON.parse(String(init?.body))).toEqual({
      from: 'Oxtunity <no-reply@oxtunity.com>',
      to: ['ana@correo.com'],
      subject: 'Asunto',
      text: 'Texto',
      html: '<p>Texto</p>',
      reply_to: 'soporte@oxtunity.com',
    });
  });

  it('sin MAIL_REPLY_TO no envía reply_to', async () => {
    const fetchImpl = fetchReturning(200, { id: 'abc' });
    const client = new ResendClient('re_test', 'no-reply@oxtunity.com', undefined, fetchImpl as unknown as typeof fetch);

    await client.send({ to: 'ana@correo.com', subject: 'A', text: 'B' });

    const body = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(body.from).toBe('no-reply@oxtunity.com');
    expect(body).not.toHaveProperty('reply_to');
  });

  it('un rechazo de Resend lanza un error con el estado y el nombre, sin el destinatario', async () => {
    const client = new ResendClient(
      're_test',
      'no-reply@oxtunity.com',
      undefined,
      fetchReturning(403, { statusCode: 403, name: 'validation_error', message: 'domain not verified' }) as unknown as typeof fetch,
    );

    const error = await client
      .send({ to: 'ana@correo.com', subject: 'A', text: 'B' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ResendSendError);
    expect(error).toMatchObject({ status: 403, code: 'validation_error' });
    expect(String((error as Error).message)).not.toContain('ana@correo.com');
  });

  it('el límite de envíos también se informa como error, para que se reintente', async () => {
    const client = new ResendClient(
      're_test',
      'no-reply@oxtunity.com',
      undefined,
      fetchReturning(429, 'not json') as unknown as typeof fetch,
    );

    await expect(
      client.send({ to: 'ana@correo.com', subject: 'A', text: 'B' }),
    ).rejects.toMatchObject({ status: 429 });
  });
});
