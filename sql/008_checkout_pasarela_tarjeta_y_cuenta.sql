-- Aurora hosted checkout: distinguish card charges and store only non-sensitive payment metadata.
ALTER TABLE public.operations DROP CONSTRAINT IF EXISTS operations_operation_type_check;
ALTER TABLE public.operations ADD CONSTRAINT operations_operation_type_check CHECK (operation_type = ANY (ARRAY['deposit','internal','external','card_payment','cashback','yield']::text[]));
ALTER TABLE public.payment_intents ADD COLUMN IF NOT EXISTS payment_method text, ADD COLUMN IF NOT EXISTS card_last4 text;
ALTER TABLE public.payment_intents DROP CONSTRAINT IF EXISTS payment_intents_payment_method_check;
ALTER TABLE public.payment_intents ADD CONSTRAINT payment_intents_payment_method_check CHECK (payment_method IS NULL OR payment_method = ANY (ARRAY['card','account']::text[]));
ALTER TABLE public.payment_intents DROP CONSTRAINT IF EXISTS payment_intents_card_last4_check;
ALTER TABLE public.payment_intents ADD CONSTRAINT payment_intents_card_last4_check CHECK (card_last4 IS NULL OR card_last4 ~ '^[0-9]{4}$');
