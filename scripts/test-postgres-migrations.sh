#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"

# Supabase-provided roles exist in hosted projects; create equivalents in CI's
# disposable PostgreSQL service so migration GRANT/REVOKE statements are tested.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'ROLES'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
ROLES

migrations=(
  sql/001_initial.sql
  sql/002_staff_bootstrap.sql
  sql/003_aurora_identificadores_tarjetas_convenios.sql
  sql/004_clave_polar_identificadores_v4.sql
  sql/005_productos_tarjetas_credito_caja_ithla.sql
  sql/006_contratos_apertura_aurora_v8.sql
  sql/008_checkout_pasarela_tarjeta_y_cuenta.sql
  sql/009_servicing_disputes_credit_cards_ivr.sql
  sql/010_credit_card_applications.sql
  sql/011_credit_offer_acceptance.sql
  sql/012_credit_card_application_card_link.sql
  sql/013_customer_number_permanent.sql
  sql/014_business_credit_card_guard.sql
  sql/015_score_scale_0_10.sql
  sql/016_customer_portal_notifications_terms.sql
  sql/017_account_closure_workflow.sql
  sql/20261227_access_recovery_requests.sql
)

for migration in "${migrations[@]}"; do
  echo "Applying $migration"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  customer_a uuid;
  customer_b uuid;
  number_a text;
  number_b text;
BEGIN
  INSERT INTO public.customers(kind,legal_name,contact_email)
  VALUES('personal','Aurora CI Cliente A','ci-a@example.test')
  RETURNING id,customer_no INTO customer_a,number_a;

  INSERT INTO public.customers(kind,legal_name,contact_email)
  VALUES('business','Aurora CI Cliente B','ci-b@example.test')
  RETURNING id,customer_no INTO customer_b,number_b;

  IF number_a !~ '^[0-9]{12}$' OR number_b !~ '^[0-9]{12}$' OR number_a=number_b THEN
    RAISE EXCEPTION 'Customer number generation or uniqueness failed';
  END IF;

  BEGIN
    UPDATE public.customers SET customer_no='000000000000' WHERE id=customer_a;
    RAISE EXCEPTION 'Customer number mutability guard failed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='account_contracts_account_version_uidx') THEN
    RAISE EXCEPTION 'Versioned contract index is missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='customer_notifications') THEN
    RAISE EXCEPTION 'Customer notification table is missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='account_closure_requests') THEN
    RAISE EXCEPTION 'Account closure table is missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_aurora_business_credit_card') THEN
    RAISE EXCEPTION 'Business-card guard trigger is missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_aurora_customer_no') THEN
    RAISE EXCEPTION 'Permanent customer-number trigger is missing';
  END IF;
END $$;
SQL

echo "PostgreSQL migration and schema smoke tests passed."
