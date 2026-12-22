import { gunzipSync, gzip } from 'node:zlib';
import { promisify } from 'node:util';

/**
 * Compact storage of idempotency replay responses (`idempotency_keys`). A completed key used to keep the whole API
 * response as JSON: a check-out answer carries the check-in, invoice and bill twice (≈ 50 KB here, 97 KB average and
 * up to 553 KB in production), so the table reached ~200 MB and every completion wrote that much redo log.
 *
 * Responses above MIN_BYTES are stored gzip-compressed in `responseGz`; a replay decompresses them, so the client gets
 * exactly the same JSON as before. `response` then holds a small stub, so an older server version (after a rollback)
 * still recognises the key as completed and answers it as done instead of running the operation a second time.
 * IDEMPOTENCY_COMPRESS=0 switches compression off (new keys are stored as before; stored ones stay readable).
 */
const MIN_BYTES = 4096;
const gzipAsync = promisify(gzip);

export interface PackedIdempotencyResponse {
  response: unknown;
  responseGz?: string;
  responseBytes?: number;
}

function stubFor(response: any): unknown {
  const body = { success: true, idempotentReplay: true };
  return response && typeof response === 'object' && typeof response.status === 'number' && 'body' in response
    ? { status: response.status, body }
    : body;
}

export async function packIdempotencyResponse(response: unknown): Promise<PackedIdempotencyResponse> {
  if (process.env.IDEMPOTENCY_COMPRESS === '0' || response === undefined) return { response };
  let json: string;
  try {
    json = JSON.stringify(response);
  } catch {
    return { response };
  }
  if (!json || json.length < MIN_BYTES) return { response };
  const gz = await gzipAsync(Buffer.from(json, 'utf8'), { level: 6 });
  return { response: stubFor(response), responseGz: gz.toString('base64'), responseBytes: json.length };
}

/** The response to replay for a stored key document (compressed or not). */
export function unpackIdempotencyResponse(doc: any): any {
  if (doc && typeof doc.responseGz === 'string' && doc.responseGz) {
    try {
      return JSON.parse(gunzipSync(Buffer.from(doc.responseGz, 'base64')).toString('utf8'));
    } catch {
      /* unreadable: the stub still answers "done", never a second run */
    }
  }
  return doc?.response;
}
