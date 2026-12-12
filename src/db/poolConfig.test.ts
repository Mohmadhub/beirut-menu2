import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDatabaseConfigured,
  resolveDatabasePoolConfig,
  shouldUseSslForConnectionString,
} from './poolConfig';

test('isDatabaseConfigured detects DATABASE_URL or SQL_* configuration accurately', () => {
  assert.equal(isDatabaseConfigured({}), false);
  assert.equal(
    isDatabaseConfigured({ DATABASE_URL: 'postgresql://user:pass@ep-123.neon.tech/neondb' }),
    true
  );
  assert.equal(
    isDatabaseConfigured({ SQL_HOST: '10.0.0.1', SQL_DB_NAME: 'app', SQL_USER: 'appuser' }),
    true
  );
});

test('shouldUseSslForConnectionString enables SSL for remote Postgres and disables for localhost or sslmode=disable', () => {
  assert.equal(
    shouldUseSslForConnectionString('postgresql://user:pass@ep-cool.neon.tech/beirut?sslmode=require'),
    true
  );
  assert.equal(
    shouldUseSslForConnectionString('postgresql://user:pass@db.supabase.co:5432/postgres'),
    true
  );
  assert.equal(
    shouldUseSslForConnectionString('postgresql://postgres:pass@localhost:5432/beirut'),
    false
  );
  assert.equal(
    shouldUseSslForConnectionString('postgresql://user:pass@host.com:5432/db?sslmode=disable'),
    false
  );
});

test('resolveDatabasePoolConfig configures serverless limits and SSL on Vercel DATABASE_URL', () => {
  const cfg = resolveDatabasePoolConfig({
    DATABASE_URL: 'postgresql://user:pass@ep-cool.neon.tech/beirut',
    VERCEL: '1',
  });
  assert.equal(cfg.connectionString, 'postgresql://user:pass@ep-cool.neon.tech/beirut');
  assert.equal(cfg.max, 3);
  assert.equal(cfg.allowExitOnIdle, true);
  assert.deepEqual(cfg.ssl, { rejectUnauthorized: false });
});

test('resolveDatabasePoolConfig preserves AI Studio SQL_* connection config', () => {
  const cfg = resolveDatabasePoolConfig({
    SQL_HOST: '127.0.0.1',
    SQL_USER: 'app_user',
    SQL_PASSWORD: 'secret',
    SQL_DB_NAME: 'beirut_db',
  });
  assert.equal(cfg.host, '127.0.0.1');
  assert.equal(cfg.user, 'app_user');
  assert.equal(cfg.database, 'beirut_db');
  assert.equal(cfg.max, 10);
  assert.equal(cfg.ssl, undefined);
});
