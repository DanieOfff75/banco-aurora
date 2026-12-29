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
  sql/018_vip_120_msi.sql
  sql/20261227_access_recovery_requests.sql
)

legacy_customer_id=""
for migration in "${migrations[@]}"; do
  if [[ "$migration" == "sql/013_customer_number_permanent.sql" ]]; then
    legacy_customer_id=$(psql "$DATABASE_URL" -Atqc "INSERT INTO public.customers(kind,legal_name,contact_email) VALUES('personal','Aurora CI Legacy Customer','ci-legacy@example.test') RETURNING id")
  fi
  echo "Applying $migration"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done
legacy_customer_no=$(psql "$DATABASE_URL" -Atqc "SELECT customer_no FROM public.customers WHERE id='$legacy_customer_id'")
if [[ ! "$legacy_customer_no" =~ ^[0-9]{12}$ ]]; then
  echo "Legacy customer was not backfilled with a 12-digit customer number" >&2
  exit 1
fi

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

  BEGIN
    INSERT INTO public.virtual_cards(account_id,card_number,expires_month,expires_year,card_type)
    VALUES(business_account,'9999'||lpad(nextval('public.aurora_branch_account_seq')::text,12,'0'),12,2035,'debit');
    RAISE EXCEPTION 'Business debit-card issuance guard did not reject the card';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.virtual_cards(account_id,card_number,expires_month,expires_year,card_type,credit_limit_cents,billing_cycle_day,payment_due_day)
    VALUES(business_account,'9999'||lpad(nextval('public.aurora_branch_account_seq')::text,12,'0'),12,2035,'credit',100000,15,25);
    RAISE EXCEPTION 'Business credit-card issuance guard did not reject the card';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  INSERT INTO public.credit_applications(account_id,customer_id,requested_cents,term_months,customer_type,score_at_application,note)
  VALUES(business_account,business_customer,10000,12,'business',5.00,'CI-SCORE-IDEMPOTENCE');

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

# Parse every customer dossier query against the freshly migrated schema.
customer_id=$(psql "$DATABASE_URL" -Atqc "INSERT INTO public.customers(kind,legal_name,contact_email) VALUES('personal','Aurora CI History','ci-history@example.test') RETURNING id")
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v customer_id="$customer_id" <<'HISTORY'
EXPLAIN SELECT a.id,a.account_no,a.branch_account_no,a.interbank_demo_id,a.kind,a.status,a.currency,a.created_at,
 COALESCE(sum(p.amount_cents),0)::text AS balance FROM accounts a LEFT JOIN postings p ON p.account_id=a.id
 WHERE a.customer_id=:'customer_id'::uuid GROUP BY a.id ORDER BY a.created_at DESC;
EXPLAIN SELECT vc.id,vc.card_type,vc.product_code,cp.display_name,RIGHT(vc.card_number,4) AS last4,vc.status,vc.created_at
 FROM virtual_cards vc JOIN accounts a ON a.id=vc.account_id LEFT JOIN card_products cp ON cp.code=vc.product_code
 WHERE a.customer_id=:'customer_id'::uuid ORDER BY vc.created_at DESC;
EXPLAIN SELECT id,folio,version,issued_at,accepted_at,acceptance_method FROM account_contracts
 WHERE customer_id=:'customer_id'::uuid ORDER BY issued_at DESC;
EXPLAIN SELECT DISTINCT o.id,o.receipt_reference,o.operation_type,o.description,o.amount_cents::text,o.created_at
 FROM operations o LEFT JOIN postings p ON p.operation_id=o.id LEFT JOIN accounts a ON a.id=p.account_id
 WHERE a.customer_id=:'customer_id'::uuid
 OR EXISTS(SELECT 1 FROM payment_intents pi JOIN virtual_cards vc ON vc.id=pi.card_id JOIN accounts ca ON ca.id=vc.account_id WHERE pi.operation_id=o.id AND ca.customer_id=:'customer_id'::uuid)
 OR EXISTS(SELECT 1 FROM credit_card_transactions ct JOIN virtual_cards cv ON cv.id=ct.card_id JOIN accounts ca ON ca.id=cv.account_id WHERE ct.operation_id=o.id AND ca.customer_id=:'customer_id'::uuid)
 ORDER BY o.created_at DESC LIMIT 500;
EXPLAIN SELECT id,requested_cents::text,term_months,customer_type,score_at_application,status,created_at,decided_at,note
 FROM credit_applications WHERE customer_id=:'customer_id'::uuid ORDER BY created_at DESC;
EXPLAIN SELECT id,requested_limit_cents::text,monthly_income_cents::text,monthly_expenses_cents::text,existing_debt_payment_cents::text,employment_type,employment_months,purpose,score_at_application,status,approved_limit_cents::text,created_at,decided_at,decision_note
 FROM credit_card_applications WHERE customer_id=:'customer_id'::uuid ORDER BY created_at DESC;
EXPLAIN SELECT id,principal_cents::text,outstanding_cents::text,annual_rate_bps,term_months,installment_cents::text,next_due_date,status,created_at
 FROM credit_agreements WHERE customer_id=:'customer_id'::uuid ORDER BY created_at DESC;
EXPLAIN SELECT id,notification_type,title,body,severity,created_at,read_at FROM customer_notifications
 WHERE customer_id=:'customer_id'::uuid ORDER BY created_at DESC LIMIT 100;
EXPLAIN SELECT i.id,i.installment_no,i.due_date,i.total_cents::text,i.paid_cents::text,i.status,ca.id AS agreement_id
 FROM credit_installments i JOIN credit_agreements ca ON ca.id=i.agreement_id
 WHERE ca.customer_id=:'customer_id'::uuid ORDER BY i.due_date DESC LIMIT 300;
EXPLAIN SELECT s.id,s.period_start,s.period_end,s.due_date,s.statement_balance_cents::text,s.paid_cents::text,s.status,RIGHT(vc.card_number,4) AS last4
 FROM credit_card_statements s JOIN virtual_cards vc ON vc.id=s.card_id JOIN accounts a ON a.id=vc.account_id
 WHERE a.customer_id=:'customer_id'::uuid ORDER BY s.due_date DESC LIMIT 100;
EXPLAIN SELECT t.id,t.transaction_type,t.amount_cents::text,t.description,t.created_at,RIGHT(vc.card_number,4) AS last4,o.receipt_reference
 FROM credit_card_transactions t JOIN virtual_cards vc ON vc.id=t.card_id JOIN accounts a ON a.id=vc.account_id
 JOIN operations o ON o.id=t.operation_id WHERE a.customer_id=:'customer_id'::uuid ORDER BY t.created_at DESC LIMIT 300;
EXPLAIN SELECT id,folio,reason,description,status,resolution,resolution_note,amount_cents::text,opened_at,updated_at,resolved_at
 FROM card_disputes WHERE customer_id=:'customer_id'::uuid ORDER BY opened_at DESC LIMIT 100;
EXPLAIN SELECT p.id,p.payment_mode,p.fixed_amount_cents::text,p.debit_day,p.next_run_date,p.status,p.allow_overdraft,p.overdraft_limit_cents::text,a.branch_account_no,
 p.credit_agreement_id,p.credit_card_id FROM payment_agreements p JOIN accounts a ON a.id=p.debit_account_id
 WHERE p.customer_id=:'customer_id'::uuid ORDER BY p.created_at DESC LIMIT 100;
EXPLAIN SELECT e.id,e.action,e.at,u.email AS operator FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id
 WHERE e.target_id=:'customer_id'::uuid
 OR e.target_id IN (SELECT id FROM accounts WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM account_contracts WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM credit_applications WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM credit_card_applications WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM credit_agreements WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM card_disputes WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM payment_agreements WHERE customer_id=:'customer_id'::uuid)
 OR e.target_id IN (SELECT id FROM account_closure_requests WHERE customer_id=:'customer_id'::uuid)
 ORDER BY e.at DESC LIMIT 500;
EXPLAIN SELECT id,folio,status,requested_at,signed_at,effective_at,closed_at,closure_note FROM account_closure_requests
 WHERE customer_id=:'customer_id'::uuid ORDER BY requested_at DESC LIMIT 50;
EXPLAIN SELECT e.id,e.dispute_id,d.folio,e.event_type,e.from_status,e.to_status,e.note,e.created_at,u.email AS operator
 FROM card_dispute_events e JOIN card_disputes d ON d.id=e.dispute_id
 LEFT JOIN users u ON u.id=e.actor_id WHERE d.customer_id=:'customer_id'::uuid
 ORDER BY e.created_at DESC LIMIT 300;
EXPLAIN SELECT r.id,r.account_id,r.customer_id,r.signed_by,a.status AS account_status
 FROM account_closure_requests r JOIN accounts a ON a.id=r.account_id
 WHERE r.status='scheduled' AND r.effective_at<=now()
 ORDER BY r.effective_at LIMIT 100 FOR UPDATE OF r,a SKIP LOCKED;
EXPLAIN SELECT COALESCE(sum(p.amount_cents),0)::text AS balance FROM postings p WHERE p.account_id=gen_random_uuid();
EXPLAIN SELECT COALESCE(sum(ca.outstanding_cents),0)::text AS total FROM credit_agreements ca
 WHERE ca.account_id=gen_random_uuid() AND ca.status IN ('active','delinquent','restructured');
EXPLAIN SELECT COALESCE(sum(t.amount_cents),0)::text AS total FROM credit_card_transactions t
 JOIN virtual_cards vc ON vc.id=t.card_id WHERE vc.account_id=gen_random_uuid() AND vc.card_type='credit';
EXPLAIN SELECT count(*) FROM payment_agreements WHERE debit_account_id=gen_random_uuid() AND status IN ('active','past_due');
HISTORY

# Re-running the score migration must not divide already-normalized values again.
score_before=$(psql "$DATABASE_URL" -Atqc "SELECT score_at_application::text FROM public.credit_applications WHERE note='CI-SCORE-IDEMPOTENCE' ORDER BY created_at DESC LIMIT 1")
minimum_before=$(psql "$DATABASE_URL" -Atqc "SELECT max(min_score)::text FROM public.card_products")
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/015_score_scale_0_10.sql
score_after=$(psql "$DATABASE_URL" -Atqc "SELECT score_at_application::text FROM public.credit_applications WHERE note='CI-SCORE-IDEMPOTENCE' ORDER BY created_at DESC LIMIT 1")
minimum_after=$(psql "$DATABASE_URL" -Atqc "SELECT max(min_score)::text FROM public.card_products")
if [[ "$score_before" != "$score_after" || "$minimum_before" != "$minimum_after" ]]; then
  echo "Score migration is not idempotent: score $score_before -> $score_after; minimum $minimum_before -> $minimum_after" >&2
  exit 1
fi

echo "PostgreSQL migration and schema smoke tests passed."
