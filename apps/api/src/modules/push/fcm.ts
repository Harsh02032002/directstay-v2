// Firebase Cloud Messaging (HTTP v1) sender with no extra npm dependency.
// Keys come from the environment and can be added later; until then every send is a quiet no-op.
//
//   FIREBASE_SERVICE_ACCOUNT_JSON   service-account JSON (raw or base64)   — needed to SEND pushes
//   FIREBASE_SERVICE_ACCOUNT_PATH   or a path to that JSON file
//   or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (Admin SDK style)
//   Web values may also use the VITE_FIREBASE_* / VITE_VAPID_PUBLIC_KEY names.
//   FIREBASE_WEB_API_KEY, FIREBASE_WEB_AUTH_DOMAIN, FIREBASE_PROJECT_ID,
//   FIREBASE_MESSAGING_SENDER_ID, FIREBASE_WEB_APP_ID, FIREBASE_WEB_VAPID_KEY — needed for browser push
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { isProductionMode } from "../../legacy/sandbox";

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cachedAccount: ServiceAccount | null | undefined;
let cachedToken: { value: string; expiresAt: number } | null = null;

export const isSandboxPushAllowed = ["1", "true", "yes"].includes(
  String(process.env.DIRECTSTAY_SANDBOX_ALLOW_PUSH || "").toLowerCase(),
);

function loadServiceAccount(): ServiceAccount | null {
  if (cachedAccount !== undefined) return cachedAccount;
  cachedAccount = null;
  try {
    let raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
    if (!raw && process.env.FIREBASE_SERVICE_ACCOUNT_PATH) raw = readFileSync(String(process.env.FIREBASE_SERVICE_ACCOUNT_PATH), "utf8");
    if (!raw) {
      // Same style as a Firebase Admin SDK project: three separate variables.
      const email = String(process.env.FIREBASE_CLIENT_EMAIL || "").trim();
      const key = String(process.env.FIREBASE_PRIVATE_KEY || "").trim().replace(/^"|"$/g, "");
      const pid = String(process.env.FIREBASE_PROJECT_ID || "").trim();
      if (email && key && pid) cachedAccount = { project_id: pid, client_email: email, private_key: key.replace(/\\n/g, "\n") };
      return cachedAccount;
    }
    if (!raw.startsWith("{")) raw = Buffer.from(raw, "base64").toString("utf8");
    const json = JSON.parse(raw);
    if (json?.project_id && json?.client_email && json?.private_key) {
      cachedAccount = { project_id: json.project_id, client_email: json.client_email, private_key: String(json.private_key).replace(/\\n/g, "\n") };
    }
  } catch (err) {
    console.warn("[push] FIREBASE service account could not be read:", (err as Error)?.message);
  }
  return cachedAccount;
}

/** Firebase web-app settings for the browser. These values are public by design (not secrets). */
export function webPushConfig() {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || loadServiceAccount()?.project_id || "";
  const cfg = {
    apiKey: process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_WEB_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || (projectId ? `${projectId}.firebaseapp.com` : ""),
    projectId,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.FIREBASE_WEB_APP_ID || process.env.VITE_FIREBASE_APP_ID || "",
  };
  const vapidKey = String(process.env.FIREBASE_WEB_VAPID_KEY || process.env.VITE_VAPID_PUBLIC_KEY || "").trim().replace(/^"|"$/g, "");
  // A Web Push public key is a 65-byte P-256 point (87 base64url characters, starting with "B").
  let vapidKeyError = "";
  if (vapidKey) {
    const bytes = Buffer.from(vapidKey, "base64url").length;
    if (bytes !== 65 || !vapidKey.startsWith("B")) vapidKeyError = `VAPID key looks incomplete (${vapidKey.length} characters, should be 87). Copy it again from Firebase → Cloud Messaging → Web Push certificates.`;
  }
  const ready = Boolean(cfg.apiKey && cfg.projectId && cfg.messagingSenderId && cfg.appId && vapidKey && !vapidKeyError);
  return { ready, firebase: ready ? cfg : null, vapidKey: ready ? vapidKey : "", vapidKeyError };
}

export function pushStatus() {
  const account = loadServiceAccount();
  return {
    serverReady: Boolean(account),
    projectId: account?.project_id || process.env.FIREBASE_PROJECT_ID || "",
    webReady: webPushConfig().ready,
    webError: webPushConfig().vapidKeyError,
    sendingAllowed: isProductionMode || isSandboxPushAllowed,
  };
}

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

async function accessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(account.private_key))}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) throw new Error(`Google token error ${res.status}: ${json.error_description || json.error || ""}`);
  cachedToken = { value: json.access_token, expiresAt: Date.now() + (Number(json.expires_in) || 3600) * 1000 };
  return cachedToken.value;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Absolute https link opened when a browser notification is clicked. */
  link?: string;
  data?: Record<string, string>;
}

export interface SendResult {
  ok: boolean;
  unregistered?: boolean;
  error?: string;
}

export async function sendPush(token: string, msg: PushMessage): Promise<SendResult> {
  const account = loadServiceAccount();
  if (!account) return { ok: false, unregistered: false, error: "Firebase service account not configured" };
  if (!(isProductionMode || isSandboxPushAllowed)) return { ok: false, unregistered: false, error: "Push disabled in sandbox mode" };
  try {
    const bearer = await accessToken(account);
    const data: Record<string, string> = {};
    for (const [k, v] of Object.entries({ ...(msg.data || {}), title: msg.title, body: msg.body, link: msg.link || "" })) data[k] = String(v ?? "");
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token,
          notification: { title: msg.title.slice(0, 120), body: msg.body.slice(0, 400) },
          data,
          android: { priority: "HIGH", notification: { channel_id: "directstay-alerts", sound: "default" } },
          apns: { payload: { aps: { sound: "default" } } },
          webpush: msg.link ? { fcm_options: { link: msg.link }, notification: { icon: "/favicon.ico" } } : { notification: { icon: "/favicon.ico" } },
        },
      }),
    });
    if (res.ok) return { ok: true };
    const json: any = await res.json().catch(() => ({}));
    const status = String(json?.error?.status || "");
    const detail = JSON.stringify(json?.error?.details || "");
    const unregistered = res.status === 404 || status === "NOT_FOUND" || /UNREGISTERED|INVALID_ARGUMENT/.test(detail) || (res.status === 400 && /registration token/i.test(String(json?.error?.message || "")));
    return { ok: false, unregistered, error: `${res.status} ${json?.error?.message || status}` };
  } catch (err: any) {
    return { ok: false, unregistered: false, error: String(err?.message || err) };
  }
}
