-- Aurora 2026.3: avisos del titular y contratos versionados por cuenta.
BEGIN;

-- Permite conservar todas las versiones de contrato por cuenta.
ALTER TABLE public.account_contracts
  DROP CONSTRAINT IF EXISTS account_contracts_account_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS account_contracts_account_version_uidx
  ON public.account_contracts(account_id,version);
CREATE INDEX IF NOT EXISTS account_contracts_pending_customer_idx
  ON public.account_contracts(customer_id,version,accepted_at);
ALTER TABLE public.account_contracts
  DROP CONSTRAINT IF EXISTS account_contracts_acceptance_method_check;
ALTER TABLE public.account_contracts
  ADD CONSTRAINT account_contracts_acceptance_method_check
  CHECK (acceptance_method IS NULL OR acceptance_method IN ('client_totp','client_polar'));

CREATE TABLE IF NOT EXISTS public.customer_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  notification_type text NOT NULL CHECK(notification_type IN ('contract','maintenance','credit_offer','security','general')),
  title text NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 120),
  body text NOT NULL CHECK(length(trim(body)) BETWEEN 3 AND 2000),
  severity text NOT NULL DEFAULT 'info' CHECK(severity IN ('info','success','warning','critical')),
  required boolean NOT NULL DEFAULT false,
  action_path text,
  reference_key text,
  created_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  expires_at timestamptz
);
CREATE INDEX IF NOT EXISTS customer_notifications_inbox_idx
  ON public.customer_notifications(customer_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS customer_notifications_dedupe_idx
  ON public.customer_notifications(customer_id,notification_type,reference_key)
  WHERE reference_key IS NOT NULL;

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_notifications FROM PUBLIC,anon,authenticated;
COMMENT ON TABLE public.customer_notifications IS 'Buzón privado de avisos Aurora; el servidor controla lectura, publicación y destinatarios.';
COMMIT;
