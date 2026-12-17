/**
 * Safety net for running v2 anywhere except production.
 *
 * Unless DIRECTSTAY_MODE=production is set explicitly:
 *  1. The MongoDB database name must look like a test database (test / local / sandbox / staging / dev / qa / e2e),
 *     otherwise the process exits before connecting. This keeps v2 away from the production database.
 *  2. Every outbound HTTP(S) request to a host other than localhost is blocked (SMTP webhooks, Razorpay, Aiosell / OTA,
 *     Gemini, WhatsApp …) and answered with a 503 "sandbox" response.
 *  3. nodemailer never sends: transports are replaced by a JSON transport that only logs the message.
 *
 * DIRECTSTAY_SANDBOX_ALLOW_EMAIL=true (testing a server with real guests/staff): e-mail is sent for real (SMTP, and
 * the host of EMAIL_WEBHOOK_URL is let through). Every other outbound call stays blocked.
 *
 * Imported first by legacy/main.ts, before the legacy server module runs.
 */
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config();

export const isProductionMode = String(process.env.DIRECTSTAY_MODE || '').toLowerCase() === 'production';
const TEST_DB_PATTERN = /(test|local|sandbox|staging|dev|qa|e2e)/i;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);

export function extractDbNameFromUri(uri: string): string {
  const m = String(uri || '').match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return m && m[1] ? decodeURIComponent(m[1]) : '';
}

export function assertTestDatabase(uri: string | undefined): void {
  if (!uri) return; // no database configured: the server runs on its in-memory fallback
  const dbName = extractDbNameFromUri(uri);
  if (!dbName || !TEST_DB_PATTERN.test(dbName)) {
    console.error(
      `[sandbox] Refusing to start: database "${dbName || '(none in URI)'}" does not look like a test database.\n` +
        `          Put a test database name in MONGODB_URI (e.g. .../directstay_test), or set DIRECTSTAY_MODE=production ` +
        `only on the real production server.`
    );
    process.exit(1);
  }
}

export function isLocalUrl(input: unknown): boolean {
  try {
    const raw = typeof input === 'string' ? input : (input as any)?.url || String(input);
    const u = new URL(raw, 'http://localhost');
    return LOCAL_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

/** Real e-mail in sandbox mode (everything else outbound stays blocked). */
export const isSandboxEmailAllowed = ['1', 'true', 'yes'].includes(
  String(process.env.DIRECTSTAY_SANDBOX_ALLOW_EMAIL || '').trim().toLowerCase()
);

/**
 * Automatic (scheduled) e-mails to hotels: subscription / trial reminders and daily sales reports. Only the
 * production server sends them; a sandbox (v2 test) server would otherwise send the same mails to real hotel
 * owners a second time, even with DIRECTSTAY_SANDBOX_ALLOW_EMAIL on (that switch is for e-mails a user triggers).
 */
export const areScheduledEmailsAllowed = isProductionMode;

/** Host of EMAIL_WEBHOOK_URL, the only extra host fetch may reach when sandbox e-mail is allowed. */
export function emailWebhookHost(): string {
  try {
    const raw = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
    return raw ? new URL(raw).hostname.toLowerCase() : '';
  } catch {
    return '';
  }
}

function isAllowedEmailWebhook(input: unknown): boolean {
  if (!isSandboxEmailAllowed) return false;
  const host = emailWebhookHost();
  if (!host) return false;
  try {
    const raw = typeof input === 'string' ? input : (input as any)?.url || String(input);
    return new URL(raw).hostname.toLowerCase() === host;
  } catch {
    return false;
  }
}

/** DIRECTSTAY_SANDBOX_ALLOW_PUSH=true lets a test server reach Firebase (Google token + FCM) to send real pushes. */
const isSandboxPushAllowed = ['1', 'true', 'yes', 'on'].includes(
  String(process.env.DIRECTSTAY_SANDBOX_ALLOW_PUSH || '').trim().toLowerCase()
);
const PUSH_HOSTS = new Set(['oauth2.googleapis.com', 'fcm.googleapis.com']);
function isAllowedPushHost(input: unknown): boolean {
  if (!isSandboxPushAllowed) return false;
  try {
    const raw = typeof input === 'string' ? input : (input as any)?.url || String(input);
    return PUSH_HOSTS.has(new URL(raw).hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * DIRECTSTAY_SANDBOX_ALLOW_OTA=true lets a test server reach the Aiosell channel manager (*.aiosell.com) so
 * calendar / rate / inventory pushes and room-type fetches work for a demo. Everything else stays blocked.
 */
export const isSandboxOtaAllowed = ['1', 'true', 'yes', 'on'].includes(
  String(process.env.DIRECTSTAY_SANDBOX_ALLOW_OTA || '').trim().toLowerCase()
);
export function isAllowedOtaHost(input: unknown): boolean {
  if (!isSandboxOtaAllowed) return false;
  try {
    const raw = typeof input === 'string' ? input : (input as any)?.url || String(input);
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && (host === 'aiosell.com' || host.endsWith('.aiosell.com'));
  } catch {
    return false;
  }
}

export const blockedOutbound: { url: string; at: string }[] = [];

function installSandbox() {
  assertTestDatabase(process.env.MONGODB_URI);

  const realFetch = globalThis.fetch?.bind(globalThis);
  if (realFetch) {
    globalThis.fetch = (async (input: any, init?: any) => {
      if (isLocalUrl(input) || isAllowedEmailWebhook(input) || isAllowedPushHost(input) || isAllowedOtaHost(input)) {
        return realFetch(input, init);
      }
      const url = typeof input === 'string' ? input : input?.url || String(input);
      blockedOutbound.push({ url, at: new Date().toISOString() });
      if (blockedOutbound.length > 200) blockedOutbound.shift();
      console.warn(`[sandbox] blocked outbound request: ${url.split('?')[0]}`);
      return new Response(JSON.stringify({ sandbox: true, blocked: true, message: 'Outbound calls are disabled outside production' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;
  }

  const mailer: any = (nodemailer as any)?.default || nodemailer;
  if (isSandboxEmailAllowed) {
    console.log('[sandbox] DIRECTSTAY_SANDBOX_ALLOW_EMAIL is on: e-mail is sent for real.');
  } else if (mailer && typeof mailer.createTransport === 'function') {
    const realCreate = mailer.createTransport.bind(mailer);
    mailer.createTransport = (_opts?: any) => {
      const transport = realCreate({ jsonTransport: true });
      const send = transport.sendMail.bind(transport);
      transport.sendMail = async (msg: any) => {
        console.warn(`[sandbox] e-mail NOT sent (to: ${String(msg?.to || '').replace(/(.).+@/, '$1***@')}, subject: ${msg?.subject || ''})`);
        return send(msg);
      };
      transport.verify = async () => true;
      return transport;
    };
  }
  if (isSandboxOtaAllowed) console.log('[sandbox] DIRECTSTAY_SANDBOX_ALLOW_OTA is on: Aiosell (*.aiosell.com) calls are let through.');
  console.log(
    `[sandbox] Non-production mode: test database only, outbound HTTP disabled, e-mail ${isSandboxEmailAllowed ? 'ENABLED' : 'disabled'}, scheduled hotel e-mails (reminders, daily sales) disabled.`
  );
}

if (!isProductionMode) installSandbox();
