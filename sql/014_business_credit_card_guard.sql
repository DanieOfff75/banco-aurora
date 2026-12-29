-- Las personas morales pueden solicitar financiamiento empresarial,
-- pero nunca tarjetas de débito o crédito personales.
BEGIN;

CREATE OR REPLACE FUNCTION public.aurora_restrict_business_credit_cards()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  holder_kind text;
  target_account uuid;
BEGIN
  IF TG_TABLE_NAME = 'credit_card_applications' THEN
    target_account := NEW.account_id;
  ELSE
    IF NEW.card_type IS DISTINCT FROM 'credit' THEN
      RETURN NEW;
    END IF;
    target_account := NEW.account_id;
  END IF;

  SELECT c.kind INTO holder_kind
  FROM public.accounts AS a
  JOIN public.customers AS c ON c.id = a.customer_id
  WHERE a.id = target_account;

  IF holder_kind = 'business' THEN
    RAISE EXCEPTION 'Las personas morales no pueden contratar tarjetas personales de débito o crédito'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_aurora_business_credit_card_application ON public.credit_card_applications;
CREATE TRIGGER trg_aurora_business_credit_card_application
BEFORE INSERT OR UPDATE OF account_id ON public.credit_card_applications
FOR EACH ROW
EXECUTE FUNCTION public.aurora_restrict_business_credit_cards();

DROP TRIGGER IF EXISTS trg_aurora_business_credit_card ON public.virtual_cards;
CREATE TRIGGER trg_aurora_business_credit_card
BEFORE INSERT OR UPDATE OF account_id, card_type ON public.virtual_cards
FOR EACH ROW
EXECUTE FUNCTION public.aurora_restrict_business_credit_cards();

COMMENT ON FUNCTION public.aurora_restrict_business_credit_cards() IS
  'Impide emitir tarjetas personales a clientes de tipo business, incluso si se omite la validación de API.';

COMMIT;
