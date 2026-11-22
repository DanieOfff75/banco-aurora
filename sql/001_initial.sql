-- Proyecto independiente de Jaguar y SETECFI. Solo movimientos simulados.
BEGIN;
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('staff','client')),
 totp_secret text, customer_id uuid, must_change_password boolean NOT NULL DEFAULT false,
 failed_attempts int NOT NULL DEFAULT 0, locked_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL CHECK(kind IN ('personal','business')),
 legal_name text NOT NULL, tax_id text, contact_email text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES users(id)
);
ALTER TABLE users ADD CONSTRAINT users_customer_fk FOREIGN KEY (customer_id) REFERENCES customers(id);
CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL REFERENCES customers(id),
 account_no text NOT NULL UNIQUE, kind text NOT NULL CHECK(kind IN ('checking','savings','business')),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','frozen','closed')),
 currency text NOT NULL DEFAULT 'MXN' CHECK(currency='MXN'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS operations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users(id),
 operation_type text NOT NULL CHECK(operation_type IN ('deposit','internal','external')),
 idempotency_key text NOT NULL, amount_cents bigint NOT NULL CHECK(amount_cents>0),
 description text NOT NULL, destination_label text,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(actor_id,idempotency_key)
);
CREATE TABLE IF NOT EXISTS postings (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 operation_id uuid NOT NULL REFERENCES operations(id),
 account_id uuid REFERENCES accounts(id),
 clearing_bucket text,
 amount_cents bigint NOT NULL CHECK(amount_cents<>0),
 CHECK ((account_id IS NULL) <> (clearing_bucket IS NULL))
);
CREATE INDEX IF NOT EXISTS postings_account_idx ON postings(account_id);
CREATE INDEX IF NOT EXISTS operations_actor_idx ON operations(actor_id,created_at DESC);
CREATE TABLE IF NOT EXISTS audit_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid REFERENCES users(id), action text NOT NULL,
 target_id uuid, at timestamptz NOT NULL DEFAULT now()
);
-- Exclude sensitive bank tables from unauthenticated Supabase Data API access.
-- The backend uses a dedicated PostgreSQL connection; do not use client-side Supabase keys.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.users, public.customers, public.accounts, public.sessions,
  public.operations, public.postings, public.audit_events FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.postings_id_seq, public.audit_events_id_seq FROM anon, authenticated;
COMMIT;
