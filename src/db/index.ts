import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _dbTablesReadyPromise: Promise<void> | undefined;
}

export function resolveSslConfig(
  host: string,
  urlSslMode?: string | null
): boolean | { rejectUnauthorized: boolean } | undefined {
  const envSslMode = (process.env.SQL_SSL || '').trim().toLowerCase();
  const effectiveMode = envSslMode || (urlSslMode || '').trim().toLowerCase();

  if (effectiveMode === 'false' || effectiveMode === 'disable' || effectiveMode === '0') {
    return undefined;
  }
  if (effectiveMode === 'verify-full' || effectiveMode === 'strict') {
    return { rejectUnauthorized: true };
  }
  if (effectiveMode) {
    return { rejectUnauthorized: false };
  }
  const lowerHost = host.toLowerCase();
  if (
    lowerHost.includes('.supabase.') ||
    lowerHost.endsWith('.render.com') ||
    lowerHost.includes('.neon.tech') ||
    lowerHost.includes('.railway.')
  ) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

export function parseDatabaseUrlConfig(rawUrl: string): {
  connectionString: string;
  host: string;
  sslMode: string | null;
} {
  try {
    const parsed = new URL(rawUrl);
    const sslMode = parsed.searchParams.get('sslmode');
    if (sslMode) {
      // Remove sslmode from connectionString so node-postgres uses our explicit ssl option
      // instead of defaulting to strict cert verification on Supabase pooler hosts.
      parsed.searchParams.delete('sslmode');
    }
    return {
      connectionString: parsed.toString(),
      host: parsed.hostname || '',
      sslMode,
    };
  } catch {
    return {
      connectionString: rawUrl,
      host: '',
      sslMode: null,
    };
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    let rawDatabaseUrl = (process.env.DATABASE_URL || '').trim();
    let host = (process.env.SQL_HOST || '').trim();

    if (host.startsWith('/app/cloudsql/') || host.includes(':')) {
      // If host is a GCP Cloud SQL unix socket path but not running inside Cloud Run, clear host
      if (!process.env.K_SERVICE && !process.env.PORT) {
        host = '';
      }
    }

    if (rawDatabaseUrl) {
      const parsed = parseDatabaseUrlConfig(rawDatabaseUrl);
      const ssl = resolveSslConfig(parsed.host, parsed.sslMode);

      global._postgresPool = new Pool({
        connectionString: parsed.connectionString,
        ...(ssl !== undefined ? { ssl } : {}),
        max: 10,
        connectionTimeoutMillis: 15000,
        idleTimeoutMillis: 30000,
      });
    } else {
      const rawPort = (process.env.SQL_PORT || '').trim();
      const parsedPort = rawPort ? Number(rawPort) : 5432;
      const ssl = resolveSslConfig(host);

      global._postgresPool = new Pool({
        ...(host ? { host } : {}),
        port: parsedPort,
        user: (process.env.SQL_USER || '').trim() || undefined,
        password: process.env.SQL_PASSWORD,
        database: (process.env.SQL_DB_NAME || '').trim() || undefined,
        ...(ssl !== undefined ? { ssl } : {}),
        max: 10,
        connectionTimeoutMillis: 15000,
        idleTimeoutMillis: 30000,
      });
    }

    global._postgresPool.on('error', (err) => {
      // Benign remote database idle timeouts / connection termination (e.g. Supabase or Render scaling)
      const msg = err && typeof err.message === 'string' ? err.message : '';
      if (!msg.includes('Connection terminated unexpectedly') && !msg.includes('terminating connection')) {
        console.error('Unexpected error on idle SQL pool client:', err);
      }
      global._postgresPool = undefined;
    });
  }
  return global._postgresPool;
};

export const pool = createPool();

export const db = drizzle(pool, { schema });

const INIT_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vendor_settings (
  id INTEGER PRIMARY KEY,
  vendor_passcode_hash TEXT,
  vendor_public_key TEXT,
  vendor_token_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  key_hash TEXT NOT NULL UNIQUE,
  key_masked TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  max_devices INTEGER NOT NULL DEFAULT 1,
  bound_devices JSONB NOT NULL DEFAULT '[]'::jsonb,
  bound_device_id TEXT,
  bound_device_label TEXT,
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  activated_at TEXT,
  valid_from TEXT,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS license_orders (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  contact TEXT NOT NULL,
  requested_devices INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  device_id TEXT NOT NULL,
  device_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  processed_at TEXT,
  issued_license_id TEXT,
  issued_key_masked TEXT
);

CREATE TABLE IF NOT EXISTS scan_histories (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  license_id TEXT NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sheet_data JSONB NOT NULL,
  thumbnail_data_url TEXT,
  page_count INTEGER NOT NULL DEFAULT 1,
  template_file_name TEXT
);

CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses(status);
CREATE INDEX IF NOT EXISTS idx_license_orders_status ON license_orders(status);
CREATE INDEX IF NOT EXISTS idx_scan_histories_license_id ON scan_histories(license_id);

INSERT INTO licenses (id, key_hash, key_masked, customer_name, status, max_devices, created_at)
VALUES ('free_device_license', 'free_device_hash_placeholder', 'FREE-LICENSE', 'Free User', 'active', 1, '2026-01-01T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;
`;

const REQUIRED_TABLES = [
  'users',
  'vendor_settings',
  'licenses',
  'license_orders',
  'scan_histories',
] as const;

export async function ensureDatabaseTables(): Promise<void> {
  if (!global._dbTablesReadyPromise) {
    global._dbTablesReadyPromise = (async () => {
      const checkRes = await pool.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
        [REQUIRED_TABLES]
      );
      const existing = new Set(checkRes.rows.map((r) => r.table_name));
      const allPresent = REQUIRED_TABLES.every((t) => existing.has(t));
      if (!allPresent) {
        await pool.query(INIT_TABLES_SQL);
      } else {
        const colRes = await pool.query<{ column_name: string }>(
          `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'licenses' AND column_name = 'valid_from'`
        );
        if (colRes.rows.length === 0) {
          await pool.query(`ALTER TABLE licenses ADD COLUMN IF NOT EXISTS valid_from TEXT`);
        }
      }
    })().catch((err) => {
      global._dbTablesReadyPromise = undefined;
      throw err;
    });
  }
  return global._dbTablesReadyPromise;
}
