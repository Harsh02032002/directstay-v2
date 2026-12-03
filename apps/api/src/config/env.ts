/** Reads and validates configuration once at startup. Fails fast with a clear message instead of failing later. */
export interface Env {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  mongodbUri: string;
  corsOrigins: string[];
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const problems: string[] = [];
  const port = Number(source.PORT || 4000);
  if (!Number.isInteger(port) || port <= 0) problems.push('PORT must be a positive integer');
  const nodeEnv = (source.NODE_ENV || 'development') as Env['nodeEnv'];
  if (!['development', 'production', 'test'].includes(nodeEnv)) problems.push('NODE_ENV must be development|production|test');
  const mongodbUri = String(source.MONGODB_URI || '').trim();
  if (!/^mongodb(\+srv)?:\/\//.test(mongodbUri)) problems.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  if (problems.length) throw new Error(`Invalid configuration:\n - ${problems.join('\n - ')}`);
  const corsOrigins = String(source.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return { port, nodeEnv, mongodbUri, corsOrigins };
}
