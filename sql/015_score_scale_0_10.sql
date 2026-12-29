-- Escala de score Aurora: 0.00 a 10.00.
-- Los valores históricos 300–1000 se normalizan dividiendo entre 100.
BEGIN;

ALTER TABLE public.card_products
  DROP CONSTRAINT IF EXISTS card_products_min_score_check;
ALTER TABLE public.card_products
  ALTER COLUMN min_score TYPE numeric(4,2)
  USING round(min_score::numeric / 100, 2);
ALTER TABLE public.card_products
  ADD CONSTRAINT card_products_min_score_check
  CHECK (min_score >= 0.00 AND min_score <= 10.00);

ALTER TABLE public.credit_applications
  DROP CONSTRAINT IF EXISTS credit_applications_score_at_application_check;
ALTER TABLE public.credit_applications
  ALTER COLUMN score_at_application TYPE numeric(4,2)
  USING round(score_at_application::numeric / 100, 2);
ALTER TABLE public.credit_applications
  ADD CONSTRAINT credit_applications_score_at_application_check
  CHECK (score_at_application >= 0.00 AND score_at_application <= 10.00);

ALTER TABLE public.credit_card_applications
  DROP CONSTRAINT IF EXISTS credit_card_applications_score_at_application_check;
ALTER TABLE public.credit_card_applications
  ALTER COLUMN score_at_application TYPE numeric(4,2)
  USING round(score_at_application::numeric / 100, 2);
ALTER TABLE public.credit_card_applications
  ADD CONSTRAINT credit_card_applications_score_at_application_check
  CHECK (score_at_application >= 0.00 AND score_at_application <= 10.00);

COMMENT ON COLUMN public.card_products.min_score IS
  'Score mínimo Aurora en escala de 0.00 a 10.00.';
COMMENT ON COLUMN public.credit_applications.score_at_application IS
  'Score calculado al presentar la solicitud, escala 0.00 a 10.00.';
COMMENT ON COLUMN public.credit_card_applications.score_at_application IS
  'Score calculado al presentar la solicitud, escala 0.00 a 10.00.';

COMMIT;
