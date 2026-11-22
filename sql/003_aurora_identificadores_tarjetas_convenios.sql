-- Banco Aurora V3 · Identificadores de cuenta y cobros simulados.
-- Instalar UNA VEZ, despues de 001_initial.sql y 002_staff_bootstrap.sql.
-- En la instancia Banco Aurora activa, estas migraciones ya se aplicaron.
-- No afecta tablas de Jaguar ni SETECFI; conserva cuentas/operaciones previas.
BEGIN;
CREATE SEQUENCE IF NOT EXISTS public.aurora_branch_account_seq START WITH 100000000001 INCREMENT BY 1;
ALTER TABLE public.accounts
 ADD COLUMN IF NOT EXISTS branch_account_no text,
 ADD COLUMN IF NOT EXISTS interbank_demo_id text,
 ADD COLUMN IF NOT EXISTS bic_demo text;
ALTER TABLE public.accounts
 ALTER COLUMN branch_account_no SET DEFAULT lpad(nextval('public.aurora_branch_account_seq'::regclass)::text,12,'0');
UPDATE public.accounts
 SET branch_account_no=lpad(nextval('public.aurora_branch_account_seq'::regclass)::text,12,'0')
 WHERE branch_account_no IS NULL;
UPDATE public.accounts SET interbank_demo_id='999'||branch_account_no||'000'
 WHERE interbank_demo_id IS NULL;
UPDATE public.accounts SET bic_demo='AURXMXTSXXX' WHERE bic_demo IS NULL;
ALTER TABLE public.accounts
 ALTER COLUMN branch_account_no SET NOT NULL,
 ALTER COLUMN interbank_demo_id SET NOT NULL,
 ALTER COLUMN bic_demo SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS aurora_accounts_branch_no_idx ON public.accounts(branch_account_no);
CREATE UNIQUE INDEX IF NOT EXISTS aurora_accounts_interbank_demo_idx ON public.accounts(interbank_demo_id);

CREATE OR REPLACE FUNCTION public.aurora_fill_demo_identifiers()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
 AS $function$
BEGIN
 IF NEW.branch_account_no IS NULL THEN
  NEW.branch_account_no:=lpad(nextval('public.aurora_branch_account_seq'::regclass)::text,12,'0');
 END IF;
 NEW.interbank_demo_id:='999'||NEW.branch_account_no||'000';
 NEW.bic_demo:='AURXMXTSXXX';
 RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_aurora_demo_identifiers ON public.accounts;
CREATE TRIGGER trg_aurora_demo_identifiers BEFORE INSERT OR UPDATE OF branch_account_no
 ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.aurora_fill_demo_identifiers();

ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS receipt_reference text;
UPDATE public.operations SET receipt_reference='AU-'||replace(id::text,'-','') WHERE receipt_reference IS NULL;
ALTER TABLE public.operations ALTER COLUMN receipt_reference SET DEFAULT 'AU-'||replace(gen_random_uuid()::text,'-','');
ALTER TABLE public.operations ALTER COLUMN receipt_reference SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS aurora_operations_receipt_ref_idx ON public.operations(receipt_reference);

CREATE TABLE IF NOT EXISTS public.merchant_links(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 merchant_key text NOT NULL UNIQUE,
 display_name text NOT NULL,
 destination_account_id uuid NOT NULL REFERENCES public.accounts(id),
 status text NOT NULL DEFAULT 'disabled' CHECK(status IN ('disabled','active')),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.merchant_links ADD COLUMN IF NOT EXISTS api_key_hash text;
ALTER TABLE public.merchant_links ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX IF NOT EXISTS aurora_merchants_unique_api_key_hash ON public.merchant_links(api_key_hash);

CREATE TABLE IF NOT EXISTS public.payment_intents(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 merchant_link_id uuid NOT NULL REFERENCES public.merchant_links(id),
 external_charge_ref text NOT NULL,
 amount_cents bigint NOT NULL CHECK(amount_cents>0),
 currency text NOT NULL DEFAULT 'MXN' CHECK(currency='MXN'),
 state text NOT NULL DEFAULT 'created' CHECK(state IN ('created','authorized','declined','cancelled')),
 operation_id uuid UNIQUE REFERENCES public.operations(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(merchant_link_id,external_charge_ref)
);
ALTER TABLE public.payment_intents ADD COLUMN IF NOT EXISTS decline_reason text;
ALTER TABLE public.payment_intents ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT (now()+interval '30 minutes');
CREATE INDEX IF NOT EXISTS aurora_payment_intents_expiration_idx ON public.payment_intents(expires_at);
ALTER TABLE public.payment_intents ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.virtual_cards(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id),
 card_number text NOT NULL UNIQUE CHECK(card_number ~ '^9999[0-9]{12}$'),
 expires_month smallint NOT NULL CHECK(expires_month BETWEEN 1 AND 12),
 expires_year smallint NOT NULL CHECK(expires_year BETWEEN 2026 AND 2100),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','frozen','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aurora_virtual_cards_account_idx ON public.virtual_cards(account_id);

CREATE TABLE IF NOT EXISTS public.credit_line_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id),
 requested_limit_cents bigint NOT NULL CHECK(requested_limit_cents>0),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','approved','rejected')),
 approved_limit_cents bigint CHECK(approved_limit_cents>=0),
 created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.merchant_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.virtual_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_line_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.merchant_links,public.payment_intents,public.virtual_cards,public.credit_line_requests FROM anon,authenticated;
REVOKE ALL ON SEQUENCE public.aurora_branch_account_seq FROM anon,authenticated;
COMMIT;

-- Cuenta de sucursal: 12 digitos. Identificador interbancario de simulacion:
-- 18 digitos con prefijo 999; NO es una CLABE valida de una institucion real.
-- Codigo internacional AURXMXTSXXX: solamente identificador interno de juego.
-- Tarjetas de 16 digitos con prefijo 9999 y control Luhn INVALIDO intencionalmente.
-- Nunca utilizar estos numeros en redes bancarias ni aceptar tarjetas reales.
