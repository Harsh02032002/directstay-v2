import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractDbNameFromUri, isLocalUrl } from './sandbox';

const here = path.dirname(fileURLToPath(import.meta.url));

test('extracts the database name from a MongoDB URI', () => {
  assert.equal(extractDbNameFromUri('mongodb://u:p@127.0.0.1:27017/directstay_test?authSource=admin'), 'directstay_test');
  assert.equal(extractDbNameFromUri('mongodb+srv://u:p@cluster0.x.mongodb.net/hotel?retryWrites=true'), 'hotel');
  assert.equal(extractDbNameFromUri('mongodb://127.0.0.1:27017'), '');
});

test('only localhost URLs are treated as local', () => {
  assert.equal(isLocalUrl('http://localhost:3000/api/health'), true);
  assert.equal(isLocalUrl('http://127.0.0.1:3031/x'), true);
  assert.equal(isLocalUrl('https://live.aiosell.com/api/v2/cm'), false);
  assert.equal(isLocalUrl('https://api.razorpay.com/v1/payments'), false);
});

test('outbound requests are blocked and e-mails are not sent outside production', async () => {
  const res = await fetch('https://api.razorpay.com/v1/payments');
  assert.equal(res.status, 503);
  assert.equal((await res.json()).sandbox, true);
  const nodemailer = (await import('nodemailer')).default as any;
  const info = await nodemailer.createTransport({ host: 'smtp.example.com', port: 465 }).sendMail({
    from: 'a@example.com',
    to: 'b@example.com',
    subject: 'x',
    text: 'y',
  });
  assert.ok(info.message, 'JSON transport returns the message instead of sending it');
});

test('refuses to start against a non-test database', () => {
  const r = spawnSync(process.execPath, ['--import', 'tsx', path.join(here, 'sandbox.ts')], {
    env: { ...process.env, MONGODB_URI: 'mongodb://127.0.0.1:1/hotel', DIRECTSTAY_MODE: '' },
    encoding: 'utf8',
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Refusing to start/);
  const ok = spawnSync(process.execPath, ['--import', 'tsx', path.join(here, 'sandbox.ts')], {
    env: { ...process.env, MONGODB_URI: 'mongodb://127.0.0.1:1/directstay_test', DIRECTSTAY_MODE: '' },
    encoding: 'utf8',
  });
  assert.equal(ok.status, 0, ok.stderr);
});

test('DIRECTSTAY_SANDBOX_ALLOW_OTA only lets https *.aiosell.com through', () => {
  const script = `
    process.env.DIRECTSTAY_SANDBOX_ALLOW_OTA = 'true';
    const m = await import(${JSON.stringify(path.join(here, 'sandbox.ts'))});
    console.log(JSON.stringify([
      m.isAllowedOtaHost('https://live.aiosell.com/api/v2/cm/update/x'),
      m.isAllowedOtaHost('https://aiosell.com/x'),
      m.isAllowedOtaHost('http://live.aiosell.com/x'),
      m.isAllowedOtaHost('https://evil-aiosell.com/x'),
      m.isAllowedOtaHost('https://live.aiosell.com.evil.io/x'),
      m.isAllowedOtaHost('https://api.razorpay.com/v1'),
    ]));
  `;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script], {
    encoding: 'utf8',
    env: { ...process.env, DIRECTSTAY_MODE: '', MONGODB_URI: '' },
  });
  const line = String(r.stdout).trim().split('\n').pop() || '';
  assert.deepEqual(JSON.parse(line), [true, true, false, false, false, false]);
});
