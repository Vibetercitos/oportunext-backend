import { randomUUID } from 'node:crypto';
import { RedisThrottlerStorage } from '../src/shared/security/redis-throttler.storage.js';

describe('RedisThrottlerStorage', () => {
  it('cuenta peticiones concurrentes de forma atómica y expira el bloqueo', async () => {
    const url = process.env.REDIS_URL;
    if (!url) throw new Error('REDIS_URL is required for this integration test');
    const storage = new RedisThrottlerStorage(url);
    try {
      const key = randomUUID();
      const hits = await Promise.all(
        Array.from({ length: 5 }, () => storage.increment(key, 1000, 3, 1000, 'login')),
      );
      expect(hits.filter((hit) => hit.isBlocked)).toHaveLength(2);
      expect(hits.filter((hit) => !hit.isBlocked)).toHaveLength(3);
      await new Promise((resolve) => setTimeout(resolve, 1100));
      expect((await storage.increment(key, 1000, 3, 1000, 'login')).isBlocked).toBe(false);
    } finally {
      storage.onApplicationShutdown();
    }
  });
});
