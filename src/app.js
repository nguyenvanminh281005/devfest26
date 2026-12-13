import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tracer from 'dd-trace';
import { CATEGORIES, getCounts, getSnacks, isValidCategory } from './data/snacks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

function logJson(level, message, fields = {}) {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const record = {
    timestamp: new Date().toISOString(),
    level,
    service: process.env.DD_SERVICE || 'snack-quest',
    env: process.env.DD_ENV || 'development',
    message,
    ...fields,
  };

  try {
    const span = tracer.scope().active();
    if (span) {
      const ctx = span.context();
      record.dd = {
        trace_id: ctx.toTraceId(),
        span_id: ctx.toSpanId(),
      };
    }
  } catch {
    // Tracer not active in local/test runs
  }

  console.log(JSON.stringify(record));
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.static(PUBLIC_DIR));

  // Public client configuration for Datadog Browser RUM + Session Replay.
  // Never exposes server secrets such as DD_API_KEY.
  app.get('/rum-config', (req, res) => {
    const applicationId = process.env.DD_RUM_APPLICATION_ID || '';
    const clientToken = process.env.DD_RUM_CLIENT_TOKEN || '';
    const enabled = Boolean(applicationId && clientToken);

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      enabled,
      applicationId: enabled ? applicationId : undefined,
      clientToken: enabled ? clientToken : undefined,
      site: process.env.DD_SITE || 'datadoghq.com',
      service: process.env.DD_RUM_SERVICE || `${process.env.DD_SERVICE || 'snack-quest'}-web`,
      env: process.env.DD_ENV || 'production',
      version: process.env.DD_VERSION || '1.0.0',
    });
  });

  app.get('/get', (req, res) => {
    const startedAt = performance.now();
    const rawCategory = req.query.category;
    const category =
      rawCategory === undefined || rawCategory === ''
        ? 'All'
        : String(rawCategory).trim();

    if (!isValidCategory(category)) {
      const durationMs = Number((performance.now() - startedAt).toFixed(2));
      logJson('warn', 'GET /get invalid category', {
        http: { method: 'GET', route: '/get', status_code: 400 },
        category,
        duration_ms: durationMs,
      });

      return res.status(400).json({
        error: `Invalid category "${category}". Allowed values: ${CATEGORIES.join(', ')}`,
        allowedCategories: [...CATEGORIES],
      });
    }

    const items = getSnacks(category);
    const counts = getCounts();
    const durationMs = Number((performance.now() - startedAt).toFixed(2));

    logJson('info', 'GET /get served snacks', {
      http: { method: 'GET', route: '/get', status_code: 200 },
      category,
      item_count: items.length,
      duration_ms: durationMs,
    });

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      category,
      counts,
      items,
    });
  });

  app.use((req, res) => {
    if (req.path.startsWith('/get') || req.accepts('json') === 'json') {
      return res.status(404).json({ error: 'Not found' });
    }
    return res.status(404).send('Not found');
  });

  return app;
}
