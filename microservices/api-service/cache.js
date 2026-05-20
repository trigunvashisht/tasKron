const Redis = require('ioredis');
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
let redis = null;
try {
  redis = new Redis(REDIS_URL);
  redis.on('error', (err) => console.warn('api-service cache redis error', err && err.message ? err.message : err));
  if (!process.env.REDIS_URL) console.log('api-service: REDIS_URL not provided — using fallback redis://localhost:6379');
} catch (e) {
  console.warn('api-service: failed to initialize Redis cache (cache disabled)', e && e.message ? e.message : e);
}

async function getOrSet(key, ttlSeconds, loaderFn) {
  if (!redis) {
    // fallback: no caching
    return await loaderFn();
  }
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);
  const data = await loaderFn();
  await redis.set(key, JSON.stringify(data), 'EX', ttlSeconds);
  return data;
}

async function invalidate(keyPattern) {
  if (!redis) return;
  // simple approach: scan keys matching pattern and del them
  const stream = redis.scanStream({ match: keyPattern, count: 100 });
  for await (const keys of stream) {
    if (keys.length) await redis.del(...keys);
  }
}

module.exports = { getOrSet, invalidate };
