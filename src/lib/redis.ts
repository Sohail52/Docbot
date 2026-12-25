import Redis from 'ioredis';

export const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

/**
 * Singleton Redis connection
 */
let cachedRedis = (global as any).redis as Redis;

if (!cachedRedis) {
  cachedRedis = (global as any).redis = new Redis(REDIS_URL, {
    // Avoid blocking on startup if redis is not run yet
    lazyConnect: true,
    maxRetriesPerRequest: null,
    retryStrategy(times) {
      if (times > 3) return null; // Stop retrying after 3 attempts
      return Math.min(times * 500, 2000);
    },
    connectTimeout: 5000,
  });
}

const redis = cachedRedis;

export default redis;
