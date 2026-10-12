import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  GeocodingPort,
  type GeocodingQuery,
} from '../../../application/ports/geocoding.port.js';

type GeoPoint = { lat: number; lng: number };

/** Hits and misses of earlier queries; `point` is null for a miss. */
export abstract class GeocodingCacheStore {
  abstract find(
    hash: string,
    now: Date,
  ): Promise<{ point: GeoPoint | null } | null>;
  abstract save(entry: {
    hash: string;
    query: string;
    point: GeoPoint | null;
    expiresAt: Date;
  }): Promise<void>;
}

export interface NominatimOptions {
  baseUrl: string;
  /** Application name and contact, required by the usage policy. */
  userAgent: string;
  timeoutMs?: number;
  minIntervalMs?: number;
}

/** Replaceable in tests. */
export interface NominatimRuntime {
  fetch: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HIT_TTL_MS = 30 * DAY_MS;
const MISS_TTL_MS = DAY_MS;

const defaultRuntime: NominatimRuntime = {
  fetch: (...args) => fetch(...args),
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Nominatim (OpenStreetMap) within its usage policy: only on demand, at most
 * one request per second for the whole process, own User-Agent, cached
 * answers, and any failure or timeout answered as "not found".
 */
export class NominatimGeocoder extends GeocodingPort {
  private readonly logger = new Logger(NominatimGeocoder.name);
  private readonly timeoutMs: number;
  private readonly minIntervalMs: number;
  private queue: Promise<void> = Promise.resolve();
  private lastRequestAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly options: NominatimOptions,
    private readonly cache: GeocodingCacheStore,
    private readonly runtime: NominatimRuntime = defaultRuntime,
  ) {
    super();
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.minIntervalMs = options.minIntervalMs ?? 1000;
  }

  async geocode(query: GeocodingQuery): Promise<GeoPoint | null> {
    const normalized = [
      query.address,
      query.district,
      query.province,
      query.department,
    ]
      .map(normalize)
      .join(' | ');
    const hash = createHash('sha256').update(normalized).digest('hex');
    const now = new Date(this.runtime.now());

    const cached = await this.cache.find(hash, now);
    if (cached) return cached.point;

    try {
      const point =
        (await this.search({
          street: query.address,
          city: query.district,
          county: query.province,
          state: query.department,
        })) ??
        (await this.search({
          q: `${query.address}, ${query.district}, ${query.province}, ${query.department}, Perú`,
        }));
      await this.cache.save({
        hash,
        query: normalized.slice(0, 500),
        point,
        expiresAt: new Date(now.getTime() + (point ? HIT_TTL_MS : MISS_TTL_MS)),
      });
      return point;
    } catch (error) {
      // Not cached: the next attempt asks again.
      this.logger.warn(
        `Geocoding failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  private async search(
    params: Record<string, string>,
  ): Promise<GeoPoint | null> {
    const url = new URL('/search', this.options.baseUrl);
    for (const [key, value] of Object.entries({
      ...params,
      countrycodes: 'pe',
      'accept-language': 'es',
      format: 'jsonv2',
      limit: '1',
    })) {
      url.searchParams.set(key, value);
    }

    await this.takeTurn();
    const response = await this.runtime.fetch(url, {
      headers: {
        'User-Agent': this.options.userAgent,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      throw new Error(`Nominatim answered ${response.status}`);
    }
    const [first] = (await response.json()) as { lat: string; lon: string }[];
    if (!first) return null;
    const point = { lat: Number(first.lat), lng: Number(first.lon) };
    return Number.isFinite(point.lat) && Number.isFinite(point.lng)
      ? point
      : null;
  }

  /** In-process queue: requests leave at least `minIntervalMs` apart. */
  private takeTurn(): Promise<void> {
    const turn = this.queue.then(async () => {
      const wait = this.lastRequestAt + this.minIntervalMs - this.runtime.now();
      if (wait > 0) await this.runtime.sleep(wait);
      this.lastRequestAt = this.runtime.now();
    });
    this.queue = turn.catch(() => undefined);
    return turn;
  }
}

/** GEOCODING_PROVIDER=disabled: the manager always places the marker by hand. */
export class DisabledGeocoder extends GeocodingPort {
  async geocode(): Promise<null> {
    return null;
  }
}
