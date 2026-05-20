require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { publishEvent } = require('./publisher');
const { signServiceToken } = require('./auth');
const { requireJwt } = require('./verifyToken');
const { connectIfConfigured } = require('./db');
const logger = require('./logger');
const promClient = require('prom-client');
promClient.collectDefaultMetrics();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true, service: 'api-service' }));

// Example: create task and publish event
// Protect task creation: only requests with a valid service token can publish events
app.post('/tasks', requireJwt, async (req, res) => {
  try {
    const body = req.body || {};
    // In production you'd save to DB here.
    const task = {
      id: Date.now().toString(),
      title: body.title || 'Untitled Task',
      createdAt: new Date()
    };

      // publish to Redis channel (fast fanout)
      await publishEvent('tasks:created', task);

      // publish to RabbitMQ queue (durable) so workers can process reliably
      try {
        const { publishToQueue } = require('./rabbitPublisher');
        await publishToQueue('task-events', task);
      } catch (err) {
        console.warn('rabbit publish failed', err.message);
      }

      // Invalidate cache for tasks list so GET /tasks returns fresh data
      try {
        const { invalidate } = require('./cache');
        // invalidate keys like tasks:list*
        await invalidate('tasks:list*');
      } catch (err) {
        console.warn('cache invalidation failed', err.message);
      }

    res.status(201).json({ ok: true, task });
  } catch (err) {
    console.error('api-service error', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Issue a service token (demo). In production, use a secure authentication flow.
app.post('/auth/service-token', (req, res) => {
  const svcSecret = req.body && req.body.serviceSecret;
  // For demo only: compare against SERVICE_SECRET env var
  if (!svcSecret || svcSecret !== process.env.SERVICE_SECRET) {
    return res.status(401).json({ error: 'Invalid service secret' });
  }
  const token = signServiceToken(process.env.SERVICE_NAME || 'unknown-service', '2h');
  return res.json({ token });
});

// GET /tasks - sample cached endpoint
app.get('/tasks', async (req, res) => {
  try {
    const { getOrSet } = require('./cache');
    const key = 'tasks:list:all';
    const tasks = await getOrSet(key, 30, async () => {
      // In a real service this would query the DB. Return example data.
      return [
        { id: '1', title: 'Cached Task 1', createdAt: new Date() },
        { id: '2', title: 'Cached Task 2', createdAt: new Date() }
      ];
    });
    res.json({ ok: true, tasks });
  } catch (err) {
    logger.error({ err: err.message }, 'GET /tasks error');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /tasks/:id - Get single task by ID
app.get('/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const task = { id, title: `Task ${id}`, status: 'todo', createdAt: new Date() };
    res.json({ ok: true, task });
  } catch (err) {
    logger.error({ err: err.message }, 'GET /tasks/:id error');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// PUT /tasks/:id - Update task
app.put('/tasks/:id', requireJwt, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, status } = req.body;
    const task = { id, title, status, updatedAt: new Date() };
    
    // Publish update event
    await publishEvent('tasks:updated', task);
    
    // Invalidate cache
    try {
      const { invalidate } = require('./cache');
      await invalidate('tasks:list*');
    } catch (err) {
      console.warn('cache invalidation failed', err.message);
    }
    
    res.json({ ok: true, task });
  } catch (err) {
    logger.error({ err: err.message }, 'PUT /tasks/:id error');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// DELETE /tasks/:id - Delete task
app.delete('/tasks/:id', requireJwt, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Publish delete event
    await publishEvent('tasks:deleted', { id });
    
    // Invalidate cache
    try {
      const { invalidate } = require('./cache');
      await invalidate('tasks:list*');
    } catch (err) {
      console.warn('cache invalidation failed', err.message);
    }
    
    res.json({ ok: true, message: `Task ${id} deleted` });
  } catch (err) {
    logger.error({ err: err.message }, 'DELETE /tasks/:id error');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// PATCH /tasks/:id - Partial update (e.g., toggle status)
app.patch('/tasks/:id', requireJwt, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const task = { id, ...updates, updatedAt: new Date() };
    
    await publishEvent('tasks:patched', task);
    
    res.json({ ok: true, task });
  } catch (err) {
    logger.error({ err: err.message }, 'PATCH /tasks/:id error');
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ========== TEST ENDPOINTS ==========

// GET /test/echo - Echo request data
app.get('/test/echo', (req, res) => {
  res.json({
    ok: true,
    method: req.method,
    url: req.url,
    headers: req.headers,
    query: req.query,
    timestamp: new Date()
  });
});

// POST /test/echo - Echo POST data
app.post('/test/echo', (req, res) => {
  res.json({
    ok: true,
    method: req.method,
    body: req.body,
    headers: req.headers,
    timestamp: new Date()
  });
});

// GET /test/delay/:ms - Delayed response
app.get('/test/delay/:ms', async (req, res) => {
  const delay = parseInt(req.params.ms) || 1000;
  await new Promise(resolve => setTimeout(resolve, delay));
  res.json({ ok: true, delayed: delay, timestamp: new Date() });
});

// GET /test/status/:code - Return specific status code
app.get('/test/status/:code', (req, res) => {
  const code = parseInt(req.params.code) || 200;
  res.status(code).json({ ok: code < 400, status: code, message: `HTTP ${code}` });
});

// GET /test/error - Simulate error
app.get('/test/error', (req, res) => {
  throw new Error('Test error triggered');
});

// GET /test/cache - Test cache behavior
app.get('/test/cache', async (req, res) => {
  try {
    const { getOrSet } = require('./cache');
    const key = 'test:cache:demo';
    const value = await getOrSet(key, 10, async () => {
      return { timestamp: new Date(), random: Math.random() };
    });
    res.json({ ok: true, cached: value, cacheKey: key });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /test/publish - Test event publishing
app.post('/test/publish', requireJwt, async (req, res) => {
  try {
    const event = req.body.event || 'test:event';
    const data = req.body.data || { test: true };
    await publishEvent(event, data);
    res.json({ ok: true, published: { event, data } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET /test/headers - Show all request headers
app.get('/test/headers', (req, res) => {
  res.json({ ok: true, headers: req.headers });
});

// GET /test/ip - Show client IP
app.get('/test/ip', (req, res) => {
  res.json({ 
    ok: true, 
    ip: req.ip,
    ips: req.ips,
    originalIp: req.headers['x-forwarded-for'] || req.connection.remoteAddress
  });
});

// GET /test/random - Random data generator
app.get('/test/random', (req, res) => {
  res.json({
    ok: true,
    random: Math.random(),
    uuid: Date.now().toString(36) + Math.random().toString(36).substr(2),
    timestamp: Date.now()
  });
});

// POST /test/validate - Test request validation
app.post('/test/validate', (req, res) => {
  const errors = [];
  if (!req.body.name) errors.push('name is required');
  if (!req.body.email) errors.push('email is required');
  if (req.body.email && !req.body.email.includes('@')) errors.push('invalid email format');
  
  if (errors.length > 0) {
    return res.status(400).json({ ok: false, errors });
  }
  
  res.json({ ok: true, message: 'Validation passed', data: req.body });
});

// GET /test/redirect - Test redirect
app.get('/test/redirect', (req, res) => {
  res.redirect('/test/echo');
});

// GET /test/cookies - Test cookie handling
app.get('/test/cookies', (req, res) => {
  res.cookie('test_cookie', 'test_value', { maxAge: 900000 });
  res.json({ ok: true, cookies: req.cookies || {}, message: 'Cookie set' });
});

// GET /test/auth - Test auth endpoint (requires token)
app.get('/test/auth', requireJwt, (req, res) => {
  res.json({ 
    ok: true, 
    authenticated: true, 
    user: req.user,
    message: 'Token is valid' 
  });
});

// GET /test/env - Show environment info (dev only)
app.get('/test/env', (req, res) => {
  res.json({
    ok: true,
    node_env: process.env.NODE_ENV || 'development',
    port: process.env.PORT || 4000,
    has_redis: !!process.env.REDIS_URL,
    has_mongo: !!process.env.MONGO_URI,
    has_rabbit: !!process.env.RABBITMQ_URL
  });
});

// GET /test/memory - Show memory usage
app.get('/test/memory', (req, res) => {
  const used = process.memoryUsage();
  res.json({
    ok: true,
    memory: {
      rss: `${Math.round(used.rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(used.heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(used.heapUsed / 1024 / 1024)} MB`,
      external: `${Math.round(used.external / 1024 / 1024)} MB`
    }
  });
});

// GET /test/uptime - Show server uptime
app.get('/test/uptime', (req, res) => {
  res.json({
    ok: true,
    uptime: {
      seconds: process.uptime(),
      formatted: `${Math.floor(process.uptime() / 60)} minutes`
    }
  });
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

const PORT = process.env.PORT || 4000;
connectIfConfigured().catch((err) => logger.warn({ err: err.message }, 'DB connect failed'));

app.listen(PORT, () => logger.info({ port: PORT }, 'api-service listening'));
