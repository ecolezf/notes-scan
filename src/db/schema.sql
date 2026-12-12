-- SmartRelevéScan PostgreSQL / Supabase Schema
-- Automatically executed on server startup via ensureDatabaseTables(),
-- and safe to run manually in the Supabase SQL Editor.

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
