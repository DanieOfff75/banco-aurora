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
DO $ci1$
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
END $ci1$;

DO $ci2$
DECLARE
  business_customer uuid;
  business_account uuid;
  merchant_id uuid;
  intent_id uuid;
  intent_state text;
  intent_expiry timestamptz;
  mismatch_id uuid;
BEGIN
  INSERT INTO public.customers(kind,legal_name,contact_email)
  VALUES('business','Aurora CI Business','ci-business@example.test')
  RETURNING id INTO business_customer;

  INSERT INTO public.accounts(customer_id,account_no,kind,branch_account_no,interbank_demo_id)
  VALUES(business_customer,'CI-'||replace(gen_random_uuid()::text,'-',''),'business',
    lpad(nextval('public.aurora_branch_account_seq')::text,12,'0'),
    '999'||lpad(nextval('public.aurora_branch_account_seq')::text,15,'0'))
  RETURNING id INTO business_account;

  BEGIN
    INSERT INTO public.credit_card_applications(
      customer_id,account_id,requested_limit_cents,monthly_income_cents,monthly_expenses_cents,
      existing_debt_payment_cents,employment_type,employment_months,purpose,
      score_at_application,affordability_ratio_bps
    ) VALUES(business_customer,business_account,100000,1000000,100000,0,
      'business_owner',24,'Prueba de bloqueo de tarjeta empresarial',5.00,1000);
    RAISE EXCEPTION 'Business credit-card guard did not reject the application';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  INSERT INTO public.merchant_links(merchant_key,display_name,destination_account_id,status)
  VALUES('CI-'||replace(gen_random_uuid()::text,'-',''),'Aurora CI Merchant',business_account,'active')
  RETURNING id INTO merchant_id;

  INSERT INTO public.payment_intents(merchant_link_id,external_charge_ref,amount_cents)
  VALUES(merchant_id,'CI-INTENT-RETRY',12500) RETURNING id INTO intent_id;

  UPDATE public.payment_intents SET expires_at=now()-interval '1 minute' WHERE id=intent_id;

  INSERT INTO public.payment_intents(merchant_link_id,external_charge_ref,amount_cents)
  VALUES(merchant_id,'CI-INTENT-RETRY',12500)
  ON CONFLICT(merchant_link_id,external_charge_ref) DO UPDATE
  SET state=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN 'created' ELSE payment_intents.state END,
      expires_at=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN now()+interval '30 minutes' ELSE payment_intents.expires_at END,
      operation_id=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN NULL ELSE payment_intents.operation_id END,
      payment_method=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN NULL ELSE payment_intents.payment_method END,
      card_last4=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN NULL ELSE payment_intents.card_last4 END,
      card_id=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN NULL ELSE payment_intents.card_id END,
      decline_reason=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN NULL ELSE payment_intents.decline_reason END,
      updated_at=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN now() ELSE payment_intents.updated_at END
  WHERE payment_intents.amount_cents=EXCLUDED.amount_cents
  RETURNING id,state,expires_at INTO intent_id,intent_state,intent_expiry;

  IF intent_state<>'created' OR intent_expiry<=now() THEN
    RAISE EXCEPTION 'Expired Jaguar payment intent was not renewed';
  END IF;

  UPDATE public.payment_intents SET state='authorized' WHERE id=intent_id;

  INSERT INTO public.payment_intents(merchant_link_id,external_charge_ref,amount_cents)
  VALUES(merchant_id,'CI-INTENT-RETRY',12500)
  ON CONFLICT(merchant_link_id,external_charge_ref) DO UPDATE
  SET state=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN 'created' ELSE payment_intents.state END,
      expires_at=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN now()+interval '30 minutes' ELSE payment_intents.expires_at END,
      updated_at=CASE WHEN payment_intents.state IN ('declined','cancelled')
        OR (payment_intents.state='created' AND payment_intents.expires_at<=now())
       THEN now() ELSE payment_intents.updated_at END
  WHERE payment_intents.amount_cents=EXCLUDED.amount_cents
  RETURNING state INTO intent_state;

  IF intent_state<>'authorized' THEN
    RAISE EXCEPTION 'Authorized payment intent was incorrectly reset';
  END IF;

  INSERT INTO public.payment_intents(merchant_link_id,external_charge_ref,amount_cents)
  VALUES(merchant_id,'CI-INTENT-RETRY',99999)
  ON CONFLICT(merchant_link_id,external_charge_ref) DO UPDATE
  SET amount_cents=EXCLUDED.amount_cents
  WHERE payment_intents.amount_cents=EXCLUDED.amount_cents
  RETURNING id INTO mismatch_id;

  IF mismatch_id IS NOT NULL THEN
    RAISE EXCEPTION 'Payment intent amount mismatch was not rejected';
  END IF;
END $ci2$;
SQL

echo "PostgreSQL migration and schema smoke tests passed."
