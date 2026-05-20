const Redis = require('ioredis');
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
let redis = null;
try {
  redis = new Redis(REDIS_URL);
  redis.on('error', (err) => console.warn('api-service redis error', err && err.message ? err.message : err));
  if (!process.env.REDIS_URL) console.log('api-service: REDIS_URL not provided — using fallback redis://localhost:6379');
} catch (e) {
  console.warn('api-service: failed to initialize Redis (publisher disabled)', e && e.message ? e.message : e);
}

async function publishEvent(channel, payload) {
  if (!redis) return;
  try {
    await redis.publish(channel, JSON.stringify(payload));
  } catch (err) {
    console.error('publishEvent error', err);
  }
}

module.exports = { publishEvent };
