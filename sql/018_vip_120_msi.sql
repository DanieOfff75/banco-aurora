BEGIN;

ALTER TABLE public.credit_applications
  DROP CONSTRAINT IF EXISTS credit_applications_term_months_check;
ALTER TABLE public.credit_applications
  ADD CONSTRAINT credit_applications_term_months_check
  CHECK (term_months BETWEEN 3 AND 120);

ALTER TABLE public.credit_agreements
  DROP CONSTRAINT IF EXISTS credit_agreements_term_months_check;
ALTER TABLE public.credit_agreements
  ADD CONSTRAINT credit_agreements_term_months_check
  CHECK (term_months BETWEEN 3 AND 120);

COMMENT ON COLUMN public.credit_applications.term_months IS
  'Plazo solicitado en meses; 120 meses solo para clientes personales VIP Aurora con score >= 9.60 y tasa 0%.';
COMMENT ON COLUMN public.credit_agreements.term_months IS
  'Plazo aprobado en meses; 120 meses es modalidad MSI VIP sujeta a score y capacidad de pago.';

COMMIT;
