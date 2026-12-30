-- Aurora 2026.4 · Solicitudes de cierre con constancia, aviso y cierre diferido.
BEGIN;
CREATE TABLE IF NOT EXISTS public.account_closure_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 folio text NOT NULL UNIQUE,
 account_id uuid NOT NULL REFERENCES public.accounts(id),
 customer_id uuid NOT NULL REFERENCES public.customers(id),
 requested_by uuid NOT NULL REFERENCES public.users(id),
 status text NOT NULL DEFAULT 'pending_signature'
   CHECK(status IN ('pending_signature','scheduled','blocked','completed','rejected')),
 document_json jsonb NOT NULL,
 sha256_hex text NOT NULL CHECK(sha256_hex ~ '^[a-f0-9]{64}$'),
 requested_at timestamptz NOT NULL DEFAULT now(),
 signed_at timestamptz,
 signed_by uuid REFERENCES public.users(id),
 effective_at timestamptz,
 closed_at timestamptz,
 closure_note text,
 CHECK((signed_at IS NULL AND signed_by IS NULL) OR (signed_at IS NOT NULL AND signed_by IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS account_closure_one_open_request_uidx
 ON public.account_closure_requests(account_id)
 WHERE status IN ('pending_signature','scheduled');
CREATE INDEX IF NOT EXISTS account_closure_due_idx
 ON public.account_closure_requests(effective_at,status);
ALTER TABLE public.account_closure_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_closure_requests FROM PUBLIC,anon,authenticated;
COMMENT ON TABLE public.account_closure_requests IS 'Cierre diferido de cuentas Aurora con validación de adeudos, firma del titular y conservación del historial.';
COMMIT;
