import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';
import { getDatabaseConnectionString, shouldUseSslForConnectionString } from './poolConfig.ts';

dotenv.config();

const connectionString = getDatabaseConnectionString(process.env);
const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

if (!connectionString && (!sqlHost || !sqlDbName || !user || !password)) {
  throw new Error(
    'Either DATABASE_URL or SQL_HOST/SQL_DB_NAME/SQL_ADMIN_USER/SQL_ADMIN_PASSWORD must be set.'
  );
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: connectionString
    ? {
        url: connectionString,
        ssl: shouldUseSslForConnectionString(connectionString, process.env.SQL_SSL)
          ? { rejectUnauthorized: false }
          : false,
      }
    : {
        host: sqlHost!,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: false,
      },
  verbose: true,
});
