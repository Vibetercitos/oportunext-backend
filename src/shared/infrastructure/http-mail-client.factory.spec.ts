import { BrevoClient } from './brevo.js';
import { createHttpMailClient } from './http-mail-client.factory.js';
import { ResendClient } from './resend.js';

const base = { MAIL_FROM: 'Oxtunity <no-reply@oxtunity.com>' };

describe('createHttpMailClient', () => {
  it('elige el cliente según MAIL_TRANSPORT', () => {
    expect(createHttpMailClient({ ...base, MAIL_TRANSPORT: 'resend', RESEND_API_KEY: 're_x' })).toBeInstanceOf(ResendClient);
    expect(createHttpMailClient({ ...base, MAIL_TRANSPORT: 'brevo', BREVO_API_KEY: 'xkeysib' })).toBeInstanceOf(BrevoClient);
    expect(createHttpMailClient({ ...base, MAIL_TRANSPORT: 'smtp' })).toBeUndefined();
  });
});
