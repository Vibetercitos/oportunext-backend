import { type AccountLinkPath, buildAccountLink } from './account-links.js';

export interface AccountEmail {
  path: AccountLinkPath;
  subject: string;
  intro: string;
  validity: string;
}

export const SET_PASSWORD: AccountEmail = {
  path: 'set-password',
  subject: 'Define tu contraseña de OportuNext',
  intro:
    'Tu organización fue registrada en OportuNext. Para entrar como gestor, define tu contraseña en este enlace:',
  validity: 'El enlace vence en 72 horas y solo se puede usar una vez.',
};

export const PASSWORD_RESET: AccountEmail = {
  path: 'reset-password',
  subject: 'Recupera tu contraseña de OportuNext',
  intro:
    'Recibimos un pedido para cambiar tu contraseña. Define una nueva en este enlace:',
  validity:
    'El enlace vence en 30 minutos y solo se puede usar una vez. Si no lo pediste, ignora este correo.',
};

/** Same subject and body whatever the transport (SMTP, Brevo or Resend). */
export function renderAccountEmail(
  email: AccountEmail,
  frontendUrl: string,
  token: string,
): { subject: string; text: string; html: string } {
  const link = buildAccountLink(frontendUrl, email.path, token);
  return {
    subject: email.subject,
    text: `${email.intro}\n\n${link}\n\n${email.validity}`,
    html: `<p>${email.intro}</p><p><a href="${link}">${link}</a></p><p>${email.validity}</p>`,
  };
}
