/**
 * JSON text for documents stored in MySQL, keeping the JavaScript types MongoDB kept:
 * Date → {"$date": iso}, Buffer → {"$binary": base64}. Everything else is plain JSON, written in the original key
 * order (the column is LONGTEXT, not the JSON type, so MySQL never reorders keys or rounds numbers).
 */

function replacer(this: any, key: string, value: unknown) {
  const raw = this?.[key];
  if (raw instanceof Date) return { $date: Number.isNaN(raw.getTime()) ? null : raw.toISOString() };
  if (Buffer.isBuffer(raw)) return { $binary: raw.toString('base64') };
  if (raw && typeof raw === 'object' && (raw as any)._bsontype === 'Binary' && (raw as any).buffer) {
    return { $binary: Buffer.from((raw as any).buffer).toString('base64') };
  }
  if (raw && typeof raw === 'object' && (raw as any)._bsontype === 'ObjectId' && typeof (raw as any).toHexString === 'function') {
    return (raw as any).toHexString();
  }
  return value;
}

function reviver(_key: string, value: any) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1) {
      if (keys[0] === '$date') return value.$date === null ? new Date(NaN) : new Date(value.$date);
      if (keys[0] === '$binary' && typeof value.$binary === 'string') return Buffer.from(value.$binary, 'base64');
    }
  }
  return value;
}

export function toDocJson(doc: unknown): string {
  return JSON.stringify(doc, replacer) ?? 'null';
}

export function fromDocJson<T = any>(text: string | Buffer | null | undefined): T {
  if (text === null || text === undefined) return null as T;
  const str = typeof text === 'string' ? text : text.toString('utf8');
  // The reviver only changes objects whose single key is "$date" or "$binary". Text without those words and
  // without \u escapes (which could spell them) has no such object, and a plain parse (much faster) is identical.
  if (!str.includes('$date') && !str.includes('$binary') && !str.includes('\\u')) return JSON.parse(str) as T;
  return JSON.parse(str, reviver) as T;
}

/** Deep copy through the same encoding (what a read after a write returns). */
export function cloneDoc<T>(doc: T): T {
  return fromDocJson<T>(toDocJson(doc));
}
