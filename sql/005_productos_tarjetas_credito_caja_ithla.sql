-- Banco Aurora: productos de debito, solicitudes de credito y traspasos de caja ITHLA.
-- Instalar solo en una base nueva despues de 001-004. En producción actual YA está aplicado.
CREATE TABLE IF NOT EXISTS public.card_products(
 code text PRIMARY KEY,display_name text NOT NULL,description text NOT NULL,
 min_score integer NOT NULL CHECK(min_score BETWEEN 0 AND 1000),
 min_balance_cents bigint NOT NULL DEFAULT 0 CHECK(min_balance_cents>=0),
 min_age_days integer NOT NULL DEFAULT 0 CHECK(min_age_days>=0),
 cashback_bps integer NOT NULL DEFAULT 0 CHECK(cashback_bps BETWEEN 0 AND 1500),
 annual_yield_bps integer NOT NULL DEFAULT 0 CHECK(annual_yield_bps BETWEEN 0 AND 1500),
 is_active boolean NOT NULL DEFAULT true,sort_order integer NOT NULL DEFAULT 1
);
INSERT INTO public.card_products(code,display_name,description,min_score,min_balance_cents,min_age_days,cashback_bps,annual_yield_bps,sort_order) VALUES
 ('base','Aurora Esencial','Tarjeta básica de débito para compras virtuales.',0,0,0,0,0,1),
 ('cashback','Aurora Brillo','Cashback virtual en compras elegibles.',600,100000,14,50,0,2),
 ('yield','Aurora Horizonte','Rendimiento diario virtual a solicitud del titular.',680,500000,30,0,150,3),
 ('premium','Aurora Boreal','Cashback y rendimiento virtual preferentes.',780,2000000,90,100,250,4)
ON CONFLICT(code) DO NOTHING;
ALTER TABLE public.card_products ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.card_products FROM anon,authenticated;
ALTER TABLE public.virtual_cards ADD COLUMN IF NOT EXISTS product_code text REFERENCES public.card_products(code);
UPDATE public.virtual_cards SET product_code='base' WHERE product_code IS NULL;
ALTER TABLE public.virtual_cards ALTER COLUMN product_code SET DEFAULT 'base';
ALTER TABLE public.virtual_cards ALTER COLUMN product_code SET NOT NULL;

CREATE TABLE IF NOT EXISTS public.credit_applications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id),
 customer_id uuid NOT NULL REFERENCES public.customers(id),
 requested_cents bigint NOT NULL CHECK(requested_cents BETWEEN 10000 AND 100000000000),
 term_months int NOT NULL CHECK(term_months BETWEEN 3 AND 60),
 customer_type text NOT NULL CHECK(customer_type IN ('personal','business')),
 score_at_application int NOT NULL CHECK(score_at_application BETWEEN 0 AND 1000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','cancelled')),
 decided_by uuid REFERENCES public.users(id),decided_at timestamptz,note text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aurora_credit_applications_customer_idx
 ON public.credit_applications(customer_id,created_at DESC);
ALTER TABLE public.credit_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.credit_applications FROM anon,authenticated;

CREATE TABLE IF NOT EXISTS public.institutional_cash_deposits(
 operation_id uuid PRIMARY KEY REFERENCES public.operations(id),
 merchant_link_id uuid NOT NULL REFERENCES public.merchant_links(id),
 registered_by uuid NOT NULL REFERENCES public.users(id),
 purpose text NOT NULL DEFAULT 'institutional_cash_transfer' CHECK(purpose='institutional_cash_transfer'),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.institutional_cash_deposits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.institutional_cash_deposits FROM anon,authenticated;

ALTER TABLE public.operations DROP CONSTRAINT IF EXISTS operations_operation_type_check;
ALTER TABLE public.operations ADD CONSTRAINT operations_operation_type_check
 CHECK(operation_type IN ('deposit','internal','external','cashback','yield'));

CREATE TABLE IF NOT EXISTS public.virtual_card_cashback(
 operation_id uuid PRIMARY KEY REFERENCES public.operations(id),
 card_id uuid NOT NULL REFERENCES public.virtual_cards(id),
 reward_operation_id uuid NOT NULL UNIQUE REFERENCES public.operations(id),
 rewarded_cents bigint NOT NULL CHECK(rewarded_cents>0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.virtual_account_yields(
 account_id uuid NOT NULL REFERENCES public.accounts(id),
 yield_date date NOT NULL,
 reward_operation_id uuid UNIQUE REFERENCES public.operations(id),
 rewarded_cents bigint NOT NULL CHECK(rewarded_cents>=0),
 PRIMARY KEY(account_id,yield_date)
);
ALTER TABLE public.virtual_card_cashback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.virtual_account_yields ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.virtual_card_cashback,public.virtual_account_yields FROM anon,authenticated;
-- No se almacenan números de tarjetas bancarias comerciales ni dinero real.
