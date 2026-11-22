-- Banco Aurora V4 · Clave Polar e identificadores de nueva generación.
-- Migración ya aplicada al proyecto de Supabase Banco Aurora.
-- NO modifica account_no, branch_account_no ni interbank_demo_id existentes.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS polar_pin_hash text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS polar_pin_failures integer NOT NULL DEFAULT 0;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS polar_pin_locked_until timestamptz;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS branch_route_demo text;
UPDATE public.accounts
SET branch_route_demo=lpad(((('x'||substr(md5(id::text),1,8))::bit(32)::bigint % 9000)+1000)::text,4,'0')
WHERE branch_route_demo IS NULL;
ALTER TABLE public.accounts ALTER COLUMN branch_route_demo SET NOT NULL;
CREATE OR REPLACE FUNCTION public.aurora_fill_demo_identifiers()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE rnd_branch text;
BEGIN
 IF NEW.branch_account_no IS NULL THEN
  rnd_branch:=lpad(((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,15))::bit(60)::bigint % 900000000000)+100000000000)::text,12,'0');
  NEW.branch_account_no:=rnd_branch;
 END IF;
 IF NEW.interbank_demo_id IS NULL THEN
  NEW.interbank_demo_id:='999'||lpad(((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,15))::bit(60)::bigint % 1000000000000000))::text,15,'0');
 END IF;
 IF NEW.bic_demo IS NULL THEN NEW.bic_demo:='AURXMXTSXXX'; END IF;
 IF NEW.branch_route_demo IS NULL THEN
  NEW.branch_route_demo:=lpad(((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,8))::bit(32)::bigint % 9000)+1000)::text,4,'0');
 END IF;
 RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_aurora_demo_identifiers ON public.accounts;
CREATE TRIGGER trg_aurora_demo_identifiers BEFORE INSERT ON public.accounts
FOR EACH ROW EXECUTE FUNCTION public.aurora_fill_demo_identifiers();
ALTER TABLE public.accounts ALTER COLUMN branch_account_no DROP DEFAULT;

-- AURXMXTSXXX es un identificador único a nivel de banco simulado,
-- no cambia por cliente. La cuenta y el ruteo de sucursal sí son distintos.
-- Clave Polar: cuatro dígitos solo para titulares autenticados, se enrola
-- con TOTP; nunca se guarda en texto plano. Requiere POLAR_PIN_PEPPER
-- privado en Vercel; nunca publicar el secreto en Github ni en el navegador.
