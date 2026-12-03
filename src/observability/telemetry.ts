/**
 * OpenTelemetry for SigNoz (ADR-021). Loaded before the app and the worker with
 * `NODE_OPTIONS=--import ./dist/observability/telemetry.js`; the backend is ESM,
 * so it must be `--import`, not `--require`.
 *
 * Without OTEL_EXPORTER_OTLP_ENDPOINT it does nothing: local development, tests
 * and CI run as before. Endpoint, ingestion key, service name and version come
 * from the standard OTEL_* variables.
 *
 * Query strings never leave the process: "Cerca de mí" sends the volunteer's
 * exact position (`near=here&lat=..&lng=..`), and outgoing calls carry
 * addresses to geocode. SQL is traced as text with placeholders, without values.
 */
import type { ClientRequest, IncomingMessage } from 'node:http';
import type { Span } from '@opentelemetry/api';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { NodeSDK } from '@opentelemetry/sdk-node';

const REDACTED = 'redacted';

/** Replaces the query string of the span's URL attributes. */
export function redactQuery(span: Span, request: ClientRequest | IncomingMessage): void {
  if ('path' in request) {
    const [path, query] = request.path.split('?', 2);
    if (query === undefined) return;
    const protocol = request.protocol || 'http:';
    span.setAttribute('url.full', `${protocol}//${request.host}${path}`);
    span.setAttribute('url.query', REDACTED);
    return;
  }
  const [path, query] = (request.url ?? '').split('?', 2);
  if (query === undefined) return;
  span.setAttribute('url.query', REDACTED);
  span.setAttribute('http.target', path);
}

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  const sdk = new NodeSDK({
    instrumentations: [
      getNodeAutoInstrumentations({
        // File system spans are noise for an API and cost ingestion.
        '@opentelemetry/instrumentation-fs': { enabled: false },
        '@opentelemetry/instrumentation-http': { requestHook: redactQuery },
      }),
    ],
  });
  sdk.start();
  process.once('SIGTERM', () => {
    void sdk.shutdown();
  });
}
