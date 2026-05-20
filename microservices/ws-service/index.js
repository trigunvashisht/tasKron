require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const Redis = require('ioredis');

const app = express();
app.get('/health', (req, res) => res.json({ ok: true, service: 'ws-service' }));

const server = http.createServer(app);
const pino = require('pino');
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const promClient = require('prom-client');
promClient.collectDefaultMetrics();

const { verifySocketToken } = require('./verifyToken');

// Simple room management: Map<room, Set<ws>>
const rooms = new Map();
function joinRoom(room, ws) {
  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(ws);
}
function leaveRoom(room, ws) {
  if (!rooms.has(room)) return;
  rooms.get(room).delete(ws);
  if (rooms.get(room).size === 0) rooms.delete(room);
}

function sendToClient(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function broadcast(data, room) {
  const payload = JSON.stringify(data);
  if (room) {
    const set = rooms.get(room);
    if (!set) return;
    for (const c of set) {
      if (c.readyState === WebSocket.OPEN) c.send(payload);
    }
    console.log(`📤 Broadcast to room "${room}": ${set.size} clients`);
    return;
  }
  let sentCount = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
      sentCount++;
    }
  });
  console.log(`📤 Broadcast to ALL: ${sentCount} clients | Event: ${data.event}`);
}

const wss = new WebSocket.Server({ server });

// Prefer explicit REDIS_URL, but fall back to localhost for easy dev.
// Set REDIS_DISABLED=1 to skip Redis entirely
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const REDIS_DISABLED = process.env.REDIS_DISABLED === '1' || process.env.REDIS_DISABLED === 'true';

let redisSub = null;
if (!REDIS_DISABLED) {
  try {
    redisSub = new Redis(REDIS_URL, {
      retryStrategy: (times) => {
        if (times > 3) {
          console.warn('ws-service: Redis connection failed after 3 retries, disabling Redis pub/sub');
          return null; // stop retrying
        }
        return Math.min(times * 200, 2000);
      },
      maxRetriesPerRequest: 3,
      enableOfflineQueue: false,
    });

    redisSub.on('error', (err) => {
      // Suppress noisy logs after initial failure
      if (err.message && err.message.includes('ECONNREFUSED')) return;
      console.warn('ws-service redisSub error:', err.message || err);
    });

    redisSub.on('connect', () => {
      console.log('ws-service: Redis connected');
    });

    redisSub.on('ready', () => {
      redisSub.subscribe('tasks:created', 'tasks:updated', 'tasks:deleted', (err, count) => {
        if (err) console.error('Redis subscribe error', err);
        else console.log('ws-service subscribed to task channels:', count);
      });
    });

    redisSub.on('message', (channel, message) => {
      try {
        const payload = JSON.parse(message);
        // Broadcast as { event: channel, payload }
        broadcast({ event: channel, payload });
        logger.info({ channel, payload }, 'Forwarded pubsub message to clients');
      } catch (err) {
        logger.error({ err: err.message }, 'ws-service message parse error');
      }
    });

    if (!process.env.REDIS_URL) console.log('ws-service: REDIS_URL not provided — using fallback redis://localhost:6379');
  } catch (e) {
    console.warn('ws-service: failed to initialize Redis (continuing without pubsub):', e && e.message ? e.message : e);
  }
} else {
  console.log('ws-service: Redis disabled via REDIS_DISABLED env var');
}

wss.on('connection', (ws, req) => {
  // Parse token from query string: ws://host:port?token=...
  let jwt = null;
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');
    if (token) jwt = verifySocketToken(token);
  } catch (e) {
    // ignore; continue as anonymous
  }

  ws.jwt = jwt;
  logger.info({ jwt: ws.jwt }, 'client connected');

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg && msg.type === 'join' && typeof msg.room === 'string') {
        joinRoom(msg.room, ws);
        logger.info({ room: msg.room }, 'client joined room');
        sendToClient(ws, { event: 'joined', room: msg.room });
      }
      // other message types can be implemented here
    } catch (err) {
      logger.warn({ err: err.message }, 'invalid ws message');
    }
  });

  ws.on('close', () => {
    // remove from all rooms
    for (const [room, set] of rooms.entries()) {
      if (set.has(ws)) {
        set.delete(ws);
        if (set.size === 0) rooms.delete(room);
      }
    }
    logger.info('client disconnected');
  });
});

// Metrics endpoint
const register = promClient.register;
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

const PORT = process.env.PORT || 4001;
server.listen(PORT, () => console.log(`ws-service listening on ${PORT}`));
