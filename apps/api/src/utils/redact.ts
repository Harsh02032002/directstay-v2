/**
 * Removes secrets and personal documents from anything that is about to be logged. Logs must never contain
 * passwords, tokens, API keys, ID document numbers or images.
 */
const SECRET_KEY = /pass(word)?|secret|token|authorization|api[-_]?key|cookie|otp|pin\b|smtp|private[-_]?key|signature|credential/i;
const PII_KEY = /aadhaar|aadhar|pan(number|no)?$|idnumber|id_number|idproof|document(number|no|front|back|image|photo)?|passport|dob|dateofbirth/i;
const DATA_URI = /^data:[^;,]+;base64,/i;
const MONGO_URI_CREDS = /(mongodb(?:\+srv)?:\/\/)[^@/\s]+@/gi;

export function redactString(value: string): string {
  let out = value.replace(MONGO_URI_CREDS, '$1***@');
  if (DATA_URI.test(out)) return `[data-uri ${out.length} chars]`;
  if (out.length > 2000) out = `${out.slice(0, 2000)}…[${out.length - 2000} more chars]`;
  return out;
}

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value !== 'object') return value;
  if (depth > 6) return '[…]';
  if (value instanceof Error) {
    return { name: value.name, message: redactString(value.message), stack: value.stack ? redactString(value.stack) : undefined, code: (value as any).code };
  }
  if (Array.isArray(value)) {
    const items = value.slice(0, 50).map((v) => redact(v, depth + 1));
    if (value.length > 50) items.push(`[…${value.length - 50} more]`);
    return items;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY.test(k)) out[k] = v ? '[redacted]' : v;
    else if (PII_KEY.test(k)) out[k] = v ? '[redacted-pii]' : v;
    else out[k] = redact(v, depth + 1);
  }
  return out;
}
