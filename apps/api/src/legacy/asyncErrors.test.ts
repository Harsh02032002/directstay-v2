import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import './asyncErrors';

test('an async handler that throws returns 500 instead of crashing the process', async () => {
  const app = express();
  app.use(express.json());
  app.post('/boom', async (req: any, res: any) => {
    const { type } = req.body; // same shape as the v1 /api/ai/analysis crash
    res.json({ ok: type.slice(0, 1) });
  });
  app.get('/fine', async (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/sync-throw', () => {
    throw new Error('sync');
  });
  const server = app.listen(0);
  const port = (server.address() as any).port;
  try {
    const r1 = await fetch(`http://127.0.0.1:${port}/boom`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(r1.status, 500);
    const r2 = await fetch(`http://127.0.0.1:${port}/fine`);
    assert.equal(r2.status, 200);
    assert.deepEqual(await r2.json(), { ok: true });
    const r3 = await fetch(`http://127.0.0.1:${port}/sync-throw`);
    assert.equal(r3.status, 500);
    assert.equal(app.get('env'), process.env.NODE_ENV || 'development', 'settings getter still works');
  } finally {
    server.close();
  }
});
