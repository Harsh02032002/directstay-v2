import { currentContext } from '../platform/requestContext';
import { redact } from './redact';

/**
 * Structured logger. Production writes one JSON object per line (easy to grep / ship to a log tool); development
 * writes readable lines. Every line carries the request id, hotel and operation of the current request, so an
 * issue can be traced to its exact module, API and business ids. Secrets and ID documents are redacted.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

let minLevel: Level = (process.env.LOG_LEVEL as Level) || 'info';
let format: 'json' | 'pretty' =
  (process.env.LOG_FORMAT as 'json' | 'pretty') ||
  (process.env.NODE_ENV === 'production' || process.env.DIRECTSTAY_MODE === 'production' ? 'json' : 'pretty');
let sink: (line: string, level: Level) => void = (line, level) => {
  if (level === 'error' || level === 'warn') process.stderr.write(line + '\n');
  else process.stdout.write(line + '\n');
};

export function configureLogger(opts: { level?: Level; format?: 'json' | 'pretty'; sink?: (line: string, level: Level) => void }): void {
  if (opts.level) minLevel = opts.level;
  if (opts.format) format = opts.format;
  if (opts.sink) sink = opts.sink;
}

function write(level: Level, msg: string, fields?: Record<string, unknown>): void {
  if (ORDER[level] < ORDER[minLevel]) return;
  const ctx = currentContext();
  const entry: Record<string, unknown> = {
    t: new Date().toISOString(),
    level,
    msg,
    ...(ctx ? { requestId: ctx.requestId, hotelId: ctx.hotelId, op: ctx.operation, refs: ctx.refs } : {}),
    ...((fields ? (redact(fields) as Record<string, unknown>) : {}) as Record<string, unknown>),
  };
  for (const k of Object.keys(entry)) if (entry[k] === undefined) delete entry[k];
  if (format === 'json') {
    sink(JSON.stringify(entry), level);
    return;
  }
  const { t, level: _l, msg: _m, ...rest } = entry;
  const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
  sink(`${String(t).slice(11, 23)} ${level.toUpperCase().padEnd(5)} ${msg}${extra}`, level);
}

export const logger = {
  debug: (msg: string, fields?: Record<string, unknown>) => write('debug', msg, fields),
  info: (msg: string, fields?: Record<string, unknown>) => write('info', msg, fields),
  warn: (msg: string, fields?: Record<string, unknown>) => write('warn', msg, fields),
  error: (msg: string, fields?: Record<string, unknown>) => write('error', msg, fields),
};
