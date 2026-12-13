import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { CATEGORIES, SNACKS, getCounts, getSnacks } from '../src/data/snacks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

describe('Snack Quest Data Immutability', () => {
  it('contains exactly 9 items with 3 per category', () => {
    assert.equal(SNACKS.length, 9);
    const counts = getCounts();
    assert.deepEqual(counts, { All: 9, Savory: 3, Sweet: 3, Drinks: 3 });
  });

  it('freezes the snack catalog and every item deeply', () => {
    assert.equal(Object.isFrozen(CATEGORIES), true);
    assert.equal(Object.isFrozen(SNACKS), true);
    for (const item of SNACKS) {
      assert.equal(Object.isFrozen(item), true);
    }

    assert.throws(() => {
      SNACKS.push({ id: 'hack' });
    }, TypeError);

    assert.throws(() => {
      SNACKS[0].name = 'Mutated';
    }, TypeError);
  });

  it('returns defensive copies from getSnacks so caller mutations do not leak', () => {
    const first = getSnacks('Savory');
    first[0].name = 'Tampered Name';
    first.push({ id: 'extra' });

    const second = getSnacks('Savory');
    assert.equal(second.length, 3);
    assert.notEqual(second[0].name, 'Tampered Name');
    assert.equal(second[0].name, SNACKS[0].name);
  });
});

describe('Snack Quest HTTP Server & Assets', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /get returns all 9 items and accurate counts', async () => {
    const res = await fetch(`${baseUrl}/get`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/json/);

    const body = await res.json();
    assert.equal(body.category, 'All');
    assert.deepEqual(body.counts, { All: 9, Savory: 3, Sweet: 3, Drinks: 3 });
    assert.equal(body.items.length, 9);

    for (const item of body.items) {
      assert.ok(item.id);
      assert.ok(item.name);
      assert.ok(item.englishName);
      assert.ok(['Savory', 'Sweet', 'Drinks'].includes(item.category));
      assert.ok(item.description);
      assert.ok(item.tag);
      assert.match(item.image, /^\/images\/[a-z0-9-]+\.jpg$/);
    }
  });

  for (const category of ['Savory', 'Sweet', 'Drinks']) {
    it(`GET /get?category=${category} returns 3 matching items and preserves full counts`, async () => {
      const res = await fetch(`${baseUrl}/get?category=${encodeURIComponent(category)}`);
      assert.equal(res.status, 200);

      const body = await res.json();
      assert.equal(body.category, category);
      assert.deepEqual(body.counts, { All: 9, Savory: 3, Sweet: 3, Drinks: 3 });
      assert.equal(body.items.length, 3);
      for (const item of body.items) {
        assert.equal(item.category, category);
      }
    });
  }

  it('GET /get?category=Invalid returns 400 with error message', async () => {
    const res = await fetch(`${baseUrl}/get?category=SpicyNoodles`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /Invalid category/i);
    assert.deepEqual(body.allowedCategories, ['All', 'Savory', 'Sweet', 'Drinks']);
  });

  it('serves all 9 local food photos with HTTP 200 and non-empty image bytes', async () => {
    for (const item of SNACKS) {
      const localPath = path.join(PUBLIC_DIR, item.image.replace(/^\//, ''));
      assert.equal(fs.existsSync(localPath), true, `Missing local image file: ${localPath}`);
      const stat = fs.statSync(localPath);
      assert.ok(stat.size > 10_000, `Image file too small (${stat.size} bytes): ${localPath}`);

      const res = await fetch(`${baseUrl}${item.image}`);
      assert.equal(res.status, 200, `Failed to serve ${item.image}`);
      assert.match(res.headers.get('content-type') || '', /^image\/jpeg/);
    }
  });

  it('serves index.html, styles.css, and app.js cleanly', async () => {
    const assets = [
      { route: '/', type: /text\/html/ },
      { route: '/styles.css', type: /text\/css/ },
      { route: '/app.js', type: /javascript/ },
    ];

    for (const asset of assets) {
      const res = await fetch(`${baseUrl}${asset.route}`);
      assert.equal(res.status, 200, `Failed to load ${asset.route}`);
      assert.match(res.headers.get('content-type') || '', asset.type);
    }
  });

  it('GET /rum-config returns public RUM config and never leaks DD_API_KEY', async () => {
    const prevApiKey = process.env.DD_API_KEY;
    const prevAppId = process.env.DD_RUM_APPLICATION_ID;
    const prevToken = process.env.DD_RUM_CLIENT_TOKEN;

    try {
      process.env.DD_API_KEY = 'super-secret-server-key';
      delete process.env.DD_RUM_APPLICATION_ID;
      delete process.env.DD_RUM_CLIENT_TOKEN;

      const resOff = await fetch(`${baseUrl}/rum-config`);
      assert.equal(resOff.status, 200);
      const bodyOff = await resOff.json();
      assert.equal(bodyOff.enabled, false);
      assert.equal(JSON.stringify(bodyOff).includes('super-secret-server-key'), false);

      process.env.DD_RUM_APPLICATION_ID = 'rum-app-123';
      process.env.DD_RUM_CLIENT_TOKEN = 'pub-token-456';

      const resOn = await fetch(`${baseUrl}/rum-config`);
      assert.equal(resOn.status, 200);
      const bodyOn = await resOn.json();
      assert.equal(bodyOn.enabled, true);
      assert.equal(bodyOn.applicationId, 'rum-app-123');
      assert.equal(bodyOn.clientToken, 'pub-token-456');
      assert.equal(JSON.stringify(bodyOn).includes('super-secret-server-key'), false);
    } finally {
      if (prevApiKey === undefined) delete process.env.DD_API_KEY;
      else process.env.DD_API_KEY = prevApiKey;
      if (prevAppId === undefined) delete process.env.DD_RUM_APPLICATION_ID;
      else process.env.DD_RUM_APPLICATION_ID = prevAppId;
      if (prevToken === undefined) delete process.env.DD_RUM_CLIENT_TOKEN;
      else process.env.DD_RUM_CLIENT_TOKEN = prevToken;
    }
  });
});
