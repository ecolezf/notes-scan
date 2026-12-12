import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = (process.env.DATABASE_URL || '').trim();
const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

if (!databaseUrl) {
  if (!sqlHost) {
    throw new Error('DATABASE_URL or SQL_HOST must be set in environment variables.');
  }
  if (!sqlDbName) {
    throw new Error('SQL_DB_NAME must be set in environment variables.');
  }
  if (!user) {
    throw new Error('SQL_ADMIN_USER or SQL_USER must be set in environment variables.');
  }
  if (!password) {
    throw new Error('SQL_ADMIN_PASSWORD or SQL_PASSWORD must be set in environment variables.');
  }
}

const sqlPort = process.env.SQL_PORT ? Number(process.env.SQL_PORT) : undefined;
const sslMode = (process.env.SQL_SSL || '').trim().toLowerCase();
const sslConfig: boolean | { rejectUnauthorized: boolean } =
  sslMode === 'verify-full' || sslMode === 'strict'
    ? { rejectUnauthorized: true }
    : sslMode === 'true' || sslMode === 'require' || sslMode === '1'
    ? { rejectUnauthorized: false }
    : false;

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
      }
    : {
        host: sqlHost!,
        ...(sqlPort && Number.isFinite(sqlPort) ? { port: sqlPort } : {}),
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: sslConfig,
      },
  verbose: true,
});
