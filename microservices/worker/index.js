require('dotenv').config();
const Redis = require('ioredis');
const pino = require('pino');
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const promClient = require('prom-client');
promClient.collectDefaultMetrics();
const express = require('express');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
let redis = null;
try {
  redis = new Redis(REDIS_URL);
  redis.on('error', (err) => logger.warn({ err: err && err.message ? err.message : err }, 'worker redis error'));

  redis.subscribe('tasks:created', (err, count) => {
    if (err) logger.error({ err: err.message }, 'worker subscribe error');
    else logger.info('worker subscribed to tasks:created');
  });

  redis.on('message', (channel, message) => {
    try {
      const payload = JSON.parse(message);
      logger.info({ channel, payload }, 'worker received pubsub message');
      // Do background processing here (emails, notifications, etc.)
    } catch (err) {
      logger.error({ err: err.message }, 'worker parse error');
    }
  });
  if (!process.env.REDIS_URL) logger.info('worker: REDIS_URL not provided — using fallback redis://localhost:6379');
} catch (e) {
  logger.warn({ err: e && e.message ? e.message : e }, 'worker: failed to initialize Redis pub/sub (continuing without it)');
}

logger.info('worker started');
// Also consume RabbitMQ durable queue if available
const amqplib = require('amqplib');
const RABBIT_URL = process.env.RABBIT_URL || 'amqp://rabbit';

async function startRabbitConsumer() {
  try {
    const conn = await amqplib.connect(RABBIT_URL);
    const ch = await conn.createChannel();
    const q = 'task-events';
    await ch.assertQueue(q, { durable: true });
    logger.info('worker connected to RabbitMQ, waiting for messages...');
    ch.consume(q, (msg) => {
      if (!msg) return;
      try {
        const payload = JSON.parse(msg.content.toString());
        logger.info({ payload }, 'worker RMQ received');
        // process payload (send email, push notifications, heavy work)
        ch.ack(msg);
      } catch (err) {
        logger.error({ err: err.message }, 'worker RMQ processing error');
        // optionally ch.nack(msg, false, true) to requeue
        ch.nack(msg, false, false);
      }
    }, { noAck: false });
  } catch (err) {
    logger.warn({ err: err.message }, 'worker cannot connect to RabbitMQ');
  }
}

startRabbitConsumer();

// Expose a small HTTP server for health and metrics
const app = express();
app.get('/health', (req, res) => res.json({ ok: true, service: 'worker' }));
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});
const METRICS_PORT = process.env.METRICS_PORT || 4202;
app.listen(METRICS_PORT, () => logger.info({ port: METRICS_PORT }, 'worker metrics server listening'));
