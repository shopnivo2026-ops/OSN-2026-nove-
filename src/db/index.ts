import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const TRANSIENT_DB_ERROR_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'EPIPE',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  '08000',
  '08001',
  '08003',
  '08004',
  '08006',
  '08007',
  '08P01',
  '53300',
  '57P01',
  '57P02',
  '57P03',
]);

export function getDbErrorCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === 'string' && code.length > 0) {
      return code;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export function isTransientDbError(err: unknown): boolean {
  const code = getDbErrorCode(err);
  if (code && TRANSIENT_DB_ERROR_CODES.has(code)) {
    return true;
  }
  if (!(err instanceof Error)) return false;
  const messages = [
    err.message,
    err.cause instanceof Error ? err.cause.message : '',
  ]
    .join(' ')
    .toLowerCase();

  return (
    messages.includes('connection terminated unexpectedly') ||
    messages.includes('connection terminated due to connection timeout') ||
    messages.includes('terminating connection due to administrator command') ||
    messages.includes('client has encountered a connection error') ||
    messages.includes('timeout exceeded when trying to connect') ||
    messages.includes('the database system is starting up') ||
    messages.includes('sorry, too many clients already')
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 15,
      idleTimeoutMillis: 30000,
      allowExitOnIdle: true,
      connectionTimeoutMillis: 15000,
      query_timeout: 20000,
      statement_timeout: 20000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err) => {
      // pg.Pool automatically evicts disconnected idle clients and opens a
      // fresh connection on the next query; skip noisy error dumps when
      // Cloud SQL scales to zero or recycles idle sockets.
      if (isTransientDbError(err)) {
        return;
      }
      console.error('SQL pool error:', err instanceof Error ? err.message : String(err));
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });

export async function pingDatabase(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
