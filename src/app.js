import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, getCounts, getSnacks, isValidCategory } from './data/snacks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.static(PUBLIC_DIR));

  app.get('/get', (req, res) => {
    const rawCategory = req.query.category;
    const category =
      rawCategory === undefined || rawCategory === ''
        ? 'All'
        : String(rawCategory).trim();

    if (!isValidCategory(category)) {
      return res.status(400).json({
        error: `Invalid category "${category}". Allowed values: ${CATEGORIES.join(', ')}`,
        allowedCategories: [...CATEGORIES],
      });
    }

    const items = getSnacks(category);
    const counts = getCounts();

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
