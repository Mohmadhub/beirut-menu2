import type { PoolConfig } from 'pg';

export interface DatabaseEnv {
  DATABASE_URL?: string;
  POSTGRES_URL?: string;
  POSTGRES_PRISMA_URL?: string;
  SQL_HOST?: string;
  SQL_PORT?: string;
  SQL_USER?: string;
  SQL_PASSWORD?: string;
  SQL_DB_NAME?: string;
  SQL_SSL?: string;
  VERCEL?: string;
  AWS_LAMBDA_FUNCTION_NAME?: string;
}

export function getDatabaseConnectionString(env: DatabaseEnv): string | undefined {
  const candidates = [env.DATABASE_URL, env.POSTGRES_URL, env.POSTGRES_PRISMA_URL];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

export function isDatabaseConfigured(env: DatabaseEnv): boolean {
  if (getDatabaseConnectionString(env)) {
    return true;
  }
  return Boolean(env.SQL_HOST?.trim() && env.SQL_DB_NAME?.trim() && env.SQL_USER?.trim());
}

export function shouldUseSslForConnectionString(connectionString: string, sqlSsl?: string): boolean {
  if (sqlSsl === 'false' || sqlSsl === '0') return false;
  if (sqlSsl === 'true' || sqlSsl === '1') return true;

  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    if (sslMode === 'disable') return false;
    if (
      sslMode === 'require' ||
      sslMode === 'verify-ca' ||
      sslMode === 'verify-full' ||
      sslMode === 'no-verify'
    ) {
      return true;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function resolveDatabasePoolConfig(env: DatabaseEnv): PoolConfig {
  const isServerless = Boolean(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME);
  const basePool: PoolConfig = {
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 10000 : 30000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: isServerless,
  };

  const connectionString = getDatabaseConnectionString(env);
  if (connectionString) {
    const useSsl = shouldUseSslForConnectionString(connectionString, env.SQL_SSL);
    return {
      ...basePool,
      connectionString,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };
  }

  const host = env.SQL_HOST?.trim();
  const useSsl = env.SQL_SSL === 'true' || env.SQL_SSL === '1';
  const port = env.SQL_PORT ? Number(env.SQL_PORT) : undefined;

  return {
    ...basePool,
    host,
    ...(port && Number.isFinite(port) ? { port } : {}),
    user: env.SQL_USER,
    password: env.SQL_PASSWORD,
    database: env.SQL_DB_NAME,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}
