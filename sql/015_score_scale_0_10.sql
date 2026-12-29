-- Escala de score Aurora: 0.00 a 10.00.
-- Normaliza valores históricos 300–1000 una sola vez; volver a ejecutar la migración
-- no vuelve a dividir valores que ya están en la escala 0.00–10.00.
BEGIN;

ALTER TABLE public.card_products DROP CONSTRAINT IF EXISTS card_products_min_score_check;
ALTER TABLE public.credit_applications DROP CONSTRAINT IF EXISTS credit_applications_score_at_application_check;
ALTER TABLE public.credit_card_applications DROP CONSTRAINT IF EXISTS credit_card_applications_score_at_application_check;

DO $score$
DECLARE
  v_type text;
  v_max numeric;
BEGIN
  SELECT data_type INTO v_type FROM information_schema.columns
   WHERE table_schema='public' AND table_name='card_products' AND column_name='min_score';
  SELECT max(min_score)::numeric INTO v_max FROM public.card_products;
  IF v_type<>'numeric' OR coalesce(v_max,0)>10 THEN
    IF coalesce(v_max,0)>10 THEN
      ALTER TABLE public.card_products ALTER COLUMN min_score TYPE numeric(4,2)
       USING round(CASE WHEN min_score::numeric>10 THEN min_score::numeric/100 ELSE min_score::numeric END,2);
    ELSE
      ALTER TABLE public.card_products ALTER COLUMN min_score TYPE numeric(4,2)
       USING min_score::numeric;
    END IF;
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
   WHERE table_schema='public' AND table_name='credit_applications' AND column_name='score_at_application';
  SELECT max(score_at_application)::numeric INTO v_max FROM public.credit_applications;
  IF v_type<>'numeric' OR coalesce(v_max,0)>10 THEN
    IF coalesce(v_max,0)>10 THEN
      ALTER TABLE public.credit_applications ALTER COLUMN score_at_application TYPE numeric(4,2)
       USING round(CASE WHEN score_at_application::numeric>10 THEN score_at_application::numeric/100 ELSE score_at_application::numeric END,2);
    ELSE
      ALTER TABLE public.credit_applications ALTER COLUMN score_at_application TYPE numeric(4,2)
       USING score_at_application::numeric;
    END IF;
  END IF;

  SELECT data_type INTO v_type FROM information_schema.columns
   WHERE table_schema='public' AND table_name='credit_card_applications' AND column_name='score_at_application';
  SELECT max(score_at_application)::numeric INTO v_max FROM public.credit_card_applications;
  IF v_type<>'numeric' OR coalesce(v_max,0)>10 THEN
    IF coalesce(v_max,0)>10 THEN
      ALTER TABLE public.credit_card_applications ALTER COLUMN score_at_application TYPE numeric(4,2)
       USING round(score_at_application::numeric/100,2);
    ELSE
      ALTER TABLE public.credit_card_applications ALTER COLUMN score_at_application TYPE numeric(4,2)
       USING score_at_application::numeric;
    END IF;
  END IF;
END
$score$;

ALTER TABLE public.card_products
  ADD CONSTRAINT card_products_min_score_check
  CHECK (min_score >= 0.00 AND min_score <= 10.00);
ALTER TABLE public.credit_applications
  ADD CONSTRAINT credit_applications_score_at_application_check
  CHECK (score_at_application >= 0.00 AND score_at_application <= 10.00);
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
