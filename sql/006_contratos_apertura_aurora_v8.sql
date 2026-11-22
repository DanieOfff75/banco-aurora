-- Banco Aurora V8 · Contratos individuales de apertura y aceptación electrónica.
-- INSTALADA en Supabase Aurora. No repetir en la base actual.
-- La emisión se efectúa en la misma transacción que crea cliente/cuenta.
CREATE TABLE IF NOT EXISTS public.account_contracts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL UNIQUE REFERENCES public.accounts(id),
 customer_id uuid NOT NULL REFERENCES public.customers(id),
 folio text NOT NULL UNIQUE,
 version text NOT NULL,
 issued_at timestamptz NOT NULL DEFAULT now(),
 issued_by uuid REFERENCES public.users(id),
 document_json jsonb NOT NULL,
 sha256_hex text NOT NULL CHECK (sha256_hex ~ '^[a-f0-9]{64}$'),
 accepted_at timestamptz,
 accepted_by uuid REFERENCES public.users(id),
 acceptance_method text CHECK (acceptance_method IN ('client_totp')),
 CHECK ((accepted_at IS NULL AND accepted_by IS NULL AND acceptance_method IS NULL)
 OR (accepted_at IS NOT NULL AND accepted_by IS NOT NULL AND acceptance_method IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS account_contracts_customer_idx ON public.account_contracts(customer_id,issued_at DESC);
ALTER TABLE public.account_contracts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_contracts FROM PUBLIC,anon,authenticated;
COMMENT ON TABLE public.account_contracts IS 'Contratos de simulación Aurora; expedición de sucursal y aceptación TOTP opcional del titular. No contrato bancario real.';

-- Seguridad:
-- * Copias privadas bajo GET /api/contracts y GET /api/contracts/:id
-- * Aceptación del titular desde POST /api/contracts/:id/accept (autenticación + TOTP)
-- * Reimpresión y expedición histórica desde sección Contratos de sucursal (TOTP)
-- * Nunca anotar como aceptado el contrato recién emitido sin consentimiento.
