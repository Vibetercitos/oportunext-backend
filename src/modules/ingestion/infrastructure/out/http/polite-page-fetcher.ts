import { PageFetcher } from '../../../application/ports/opportunity-source.port.js';
import { isAllowed, parseRobots, type RobotsRules } from './robots.js';

export const INGESTION_USER_AGENT = 'oXtunity-bot/1.0 (+https://oxtunity.com; soporte@oxtunity.com)';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * ADR-023 rules: identifies oXtunity, honours robots.txt (and its crawl-delay)
 * and makes at most one request per second to each host.
 */
export class PolitePageFetcher extends PageFetcher {
  private readonly robots = new Map<string, Promise<RobotsRules>>();
  private readonly lastRequest = new Map<string, number>();

  constructor(
    private readonly minDelayMs = 1000,
    private readonly timeoutMs = 30_000,
    private readonly retryDelayMs = 5_000,
  ) {
    super();
  }

  async text(url: string): Promise<string> {
    const target = new URL(url);
    const rules = await this.rulesFor(target.origin);
    if (!isAllowed(rules, `${target.pathname}${target.search}`)) {
      throw new Error(`robots.txt no permite leer ${url}`);
    }
    let response = await this.get(target, rules).catch(() => null);
    if (!response || isTransient(response.status)) {
      // A momentary failure (network, timeout, 5xx, 429) gets one more try after a pause.
      await sleep(this.retryDelayMs);
      response = await this.get(target, rules);
    }
    if (!response.ok) throw new Error(`${url} respondió ${response.status}`);
    return response.text();
  }

  private rulesFor(origin: string): Promise<RobotsRules> {
    let rules = this.robots.get(origin);
    if (!rules) {
      rules = this.get(new URL('/robots.txt', origin), { disallow: [], allow: [], crawlDelaySeconds: null })
        .then(async (response) => (response.ok ? parseRobots(await response.text(), INGESTION_USER_AGENT) : EMPTY))
        .catch(() => EMPTY);
      this.robots.set(origin, rules);
    }
    return rules;
  }

  private async get(url: URL, rules: RobotsRules): Promise<Response> {
    const delay = Math.max(this.minDelayMs, (rules.crawlDelaySeconds ?? 0) * 1000);
    const wait = (this.lastRequest.get(url.host) ?? 0) + delay - Date.now();
    if (wait > 0) await sleep(wait);
    this.lastRequest.set(url.host, Date.now());
    return fetch(url, {
      headers: { 'User-Agent': INGESTION_USER_AGENT, Accept: 'text/html,application/javascript,*/*' },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }
}

const isTransient = (status: number) => status >= 500 || status === 429;

const EMPTY: RobotsRules = { disallow: [], allow: [], crawlDelaySeconds: null };
