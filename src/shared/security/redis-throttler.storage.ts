import { Redis } from 'ioredis';
import type { ThrottlerStorage } from '@nestjs/throttler';

// One script makes each hit and its expiry atomic across all API replicas.
const INCREMENT = `
  if redis.call('EXISTS', KEYS[2]) == 1 then
    return {tonumber(ARGV[2]) + 1, redis.call('PTTL', KEYS[1]), 1, redis.call('PTTL', KEYS[2])}
  end
  local hits = redis.call('INCR', KEYS[1])
  if hits == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
  local ttl = redis.call('PTTL', KEYS[1])
  if hits > tonumber(ARGV[2]) then
    redis.call('SET', KEYS[2], '1', 'PX', ARGV[3], 'NX')
    return {hits, ttl, 1, redis.call('PTTL', KEYS[2])}
  end
  return {hits, ttl, 0, 0}
`;

/** Shared, fail-closed rate-limit counters for production API replicas. */
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly redis: Redis;

  constructor(url: string) {
    this.redis = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    _throttlerName: string,
  ): Promise<Awaited<ReturnType<ThrottlerStorage['increment']>>> {
    const result = await this.redis.eval(
      INCREMENT,
      2,
      `throttle:${key}`,
      `throttle:${key}:blocked`,
      Math.max(1, ttl),
      limit,
      Math.max(1, blockDuration),
    );
    if (!Array.isArray(result) || result.length !== 4) {
      throw new Error('Invalid rate-limit response from Redis');
    }
    const [hits, ttlLeft, blocked, blockLeft] = result.map(Number);
    return {
      totalHits: hits,
      timeToExpire: Math.ceil(Math.max(0, ttlLeft) / 1000),
      isBlocked: blocked === 1,
      timeToBlockExpire: Math.ceil(Math.max(0, blockLeft) / 1000),
    };
  }

  onApplicationShutdown(): void {
    this.redis.disconnect();
  }
}
