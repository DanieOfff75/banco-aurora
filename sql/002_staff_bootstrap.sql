-- Banco Aurora: first-operator setup schema.
-- Install after sql/001_initial.sql on an independent database.
-- IMPORTANT: this file does not include activation tokens or credentials.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS staff_active boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.bank_bootstrap (
 id integer PRIMARY KEY CHECK (id=1),
 token_hash text,
 expires_at timestamptz NOT NULL,
 claimed_by uuid REFERENCES public.users(id),
 used_at timestamptz
);
ALTER TABLE public.bank_bootstrap ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bank_bootstrap FROM anon,authenticated;
-- A one-time activation is injected privately into the database by the administrator.
-- Never commit its raw token or reusable credential to Git.
