import type { ClientRequest, IncomingMessage } from 'node:http';
import type { Span } from '@opentelemetry/api';
import { redactQuery } from './telemetry.js';

function spanSpy() {
  const attributes: Record<string, unknown> = {};
  const span = { setAttribute: (key: string, value: unknown) => { attributes[key] = value; return span; } };
  return { span: span as unknown as Span, attributes };
}

describe('redactQuery (ADR-021)', () => {
  it('quita la ubicación exacta de una petición entrante', () => {
    const { span, attributes } = spanSpy();
    redactQuery(span, { url: '/opportunities?near=here&lat=-12.12&lng=-77.03' } as IncomingMessage);
    expect(attributes).toEqual({ 'url.query': 'redacted', 'http.target': '/opportunities' });
  });

  it('quita la query de una llamada saliente y deja la URL sin ella', () => {
    const { span, attributes } = spanSpy();
    redactQuery(span, { path: '/search?q=Av.%20Larco%20100', host: 'nominatim.openstreetmap.org', protocol: 'https:' } as ClientRequest);
    expect(attributes).toEqual({ 'url.full': 'https://nominatim.openstreetmap.org/search', 'url.query': 'redacted' });
  });

  it('no toca nada si la URL no tiene query', () => {
    const { span, attributes } = spanSpy();
    redactQuery(span, { url: '/health' } as IncomingMessage);
    redactQuery(span, { path: '/v3/smtp/email', host: 'api.brevo.com', protocol: 'https:' } as ClientRequest);
    expect(attributes).toEqual({});
  });
});
