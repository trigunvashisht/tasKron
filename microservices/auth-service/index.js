require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const pino = require('pino');
const promClient = require('prom-client');

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
promClient.collectDefaultMetrics();

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'change-me';
// For demo: a single shared SERVICE_SECRET that client services present.
const SERVICE_SECRET = process.env.SERVICE_SECRET || 'service-secret';

// AUTH_ROLES env: JSON mapping of role_id -> { secret_id, allowed_aud }
// Example: {"role1":{"secret":"s1","aud":["api-service"]}}
let AUTH_ROLES = {};
if (process.env.AUTH_ROLES) {
  try { AUTH_ROLES = JSON.parse(process.env.AUTH_ROLES); } catch (e) { logger.warn('Invalid AUTH_ROLES JSON'); }
}

// Service token exchange (legacy / simple)
app.post('/v1/token', (req, res) => {
  const { serviceName, serviceSecret } = req.body || {};
  if (!serviceName || !serviceSecret) return res.status(400).json({ error: 'Missing fields' });
  if (serviceSecret !== SERVICE_SECRET) return res.status(401).json({ error: 'Invalid credentials' });

  const payload = {
    iss: 'auth-service',
    sub: serviceName,
    aud: ['api-service', 'ws-service'],
    service: serviceName,
    type: 'service'
  };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
  res.json({ token, expiresIn: 15 * 60 });
});

// AppRole-style login: POST { role_id, secret_id }
app.post('/v1/approle/login', (req, res) => {
  const { role_id, secret_id } = req.body || {};
  if (!role_id || !secret_id) return res.status(400).json({ error: 'Missing role_id or secret_id' });
  const role = AUTH_ROLES[role_id];
  if (!role || role.secret !== secret_id) return res.status(401).json({ error: 'Invalid AppRole credentials' });

  const payload = {
    iss: 'auth-service',
    sub: role_id,
    aud: role.aud || ['api-service','ws-service'],
    role: role_id,
    type: 'approle'
  };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: role.ttl || '15m' });
  res.json({ token, expiresIn: role.ttl ? parseInt(role.ttl) : 15 * 60 });
});

app.get('/health', (req, res) => res.json({ ok: true, service: 'auth-service' }));

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

const PORT = process.env.PORT || 4100;
app.listen(PORT, () => logger.info({ port: PORT }, 'auth-service listening'));
