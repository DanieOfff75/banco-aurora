ALTER TABLE public.credit_agreements DROP CONSTRAINT IF EXISTS credit_agreements_status_check;
ALTER TABLE public.credit_agreements ADD CONSTRAINT credit_agreements_status_check CHECK (status IN ('approved','active','paid','delinquent','restructured','cancelled'));
ALTER TABLE public.credit_agreements ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
ALTER TABLE public.credit_agreements ADD COLUMN IF NOT EXISTS disbursed_at timestamptz;
ALTER TABLE public.credit_card_applications ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
