-- Banco Aurora: identificador permanente de cliente (persona física o moral).
-- 12 dígitos, independiente de cuentas, tarjetas y contratos.
-- Aplicar primero en un entorno de pruebas y respaldar la base antes de producción.

BEGIN;

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS customer_no varchar(12);

CREATE UNIQUE INDEX IF NOT EXISTS customers_customer_no_uidx
  ON public.customers (customer_no)
  WHERE customer_no IS NOT NULL;

CREATE OR REPLACE FUNCTION public.aurora_generate_customer_no()
RETURNS varchar(12)
LANGUAGE plpgsql
VOLATILE
SET search_path = public, pg_temp
AS $$
DECLARE
  candidate varchar(12);
  random_value bigint;
BEGIN
  -- Serializa la asignación para que dos transacciones no puedan elegir
  -- el mismo número tras comprobar NOT EXISTS.
  PERFORM pg_advisory_xact_lock(hashtextextended('aurora.customer_no.generator', 0));

  LOOP
    -- gen_random_uuid() usa un generador aleatorio del servidor.
    -- Se extraen 60 bits y se convierten a un identificador decimal de 12 dígitos.
    random_value := (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 15))::bit(60)::bigint);
    candidate := lpad(((random_value % 999999999999) + 1)::text, 12, '0');

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.customers c WHERE c.customer_no = candidate
    );
  END LOOP;

  RETURN candidate;
END;
$$;

CREATE OR REPLACE FUNCTION public.aurora_assign_and_protect_customer_no()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Nunca aceptar un número elegido por el cliente o por el frontend.
    NEW.customer_no := public.aurora_generate_customer_no();
    RETURN NEW;
  END IF;

  IF OLD.customer_no IS NOT NULL AND NEW.customer_no IS DISTINCT FROM OLD.customer_no THEN
    RAISE EXCEPTION 'El número de cliente es permanente y no se puede modificar'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.customer_no IS NULL OR NEW.customer_no = '' THEN
    NEW.customer_no := public.aurora_generate_customer_no();
  ELSIF NEW.customer_no !~ '^[0-9]{12}$' THEN
    RAISE EXCEPTION 'El número de cliente debe contener exactamente 12 dígitos'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_aurora_customer_no ON public.customers;
CREATE TRIGGER trg_aurora_customer_no
BEFORE INSERT OR UPDATE OF customer_no ON public.customers
FOR EACH ROW
EXECUTE FUNCTION public.aurora_assign_and_protect_customer_no();

-- Backfill de todos los clientes existentes. El trigger asigna un número distinto
-- a cada registro y el índice UNIQUE protege también contra colisiones concurrentes.
UPDATE public.customers
SET customer_no = public.aurora_generate_customer_no()
WHERE customer_no IS NULL OR customer_no = '';

ALTER TABLE public.customers
  ALTER COLUMN customer_no SET NOT NULL;

DO $
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.customers'::regclass
      AND conname = 'customers_customer_no_format_chk'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_customer_no_format_chk
      CHECK (customer_no ~ '^[0-9]{12}

COMMENT ON COLUMN public.customers.customer_no IS
  'Identificador permanente de 12 dígitos por cliente; no cambia al cerrar o abrir cuentas.';

COMMIT;
);
  END IF;
END;
$;

COMMENT ON COLUMN public.customers.customer_no IS
  'Identificador permanente de 12 dígitos por cliente; no cambia al cerrar o abrir cuentas.';

COMMIT;
