-- StellarPass API Schema

CREATE TABLE IF NOT EXISTS indexer_checkpoints (
  id INTEGER PRIMARY KEY DEFAULT 1,
  latest_ledger INTEGER NOT NULL DEFAULT 0,
  latest_timestamp TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contract_events (
  id SERIAL PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  community_id BIGINT,
  member TEXT,
  admin TEXT,
  role TEXT,
  old_role TEXT,
  expires_at BIGINT,
  wasm_hash TEXT,
  ledger INTEGER NOT NULL,
  tx_hash TEXT,
  raw_data JSONB,
  indexed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_events_community ON contract_events(community_id);
CREATE INDEX idx_events_type ON contract_events(event_type);
CREATE INDEX idx_events_ledger ON contract_events(ledger);

CREATE TABLE IF NOT EXISTS communities (
  community_id BIGINT PRIMARY KEY,
  admin TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  indexed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS memberships (
  community_id BIGINT NOT NULL,
  member TEXT NOT NULL,
  role TEXT NOT NULL,
  expires_at BIGINT,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at BIGINT NOT NULL,
  indexed_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (community_id, member)
);

CREATE INDEX idx_memberships_member ON memberships(member);

CREATE TABLE IF NOT EXISTS community_metadata (
  community_id BIGINT PRIMARY KEY REFERENCES communities(community_id),
  description TEXT,
  image_url TEXT,
  external_url TEXT,
  display_settings JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wallet_challenges (
  id SERIAL PRIMARY KEY,
  wallet TEXT NOT NULL,
  challenge TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wallet_sessions (
  id SERIAL PRIMARY KEY,
  wallet TEXT NOT NULL UNIQUE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_verification_logs (
  id SERIAL PRIMARY KEY,
  community_id BIGINT NOT NULL,
  wallet TEXT NOT NULL,
  guild_id TEXT,
  has_access BOOLEAN NOT NULL,
  verification_source TEXT NOT NULL DEFAULT 'chain',
  indexed_at TIMESTAMPTZ DEFAULT NOW()
);
