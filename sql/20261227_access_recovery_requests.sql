-- Banco Aurora: solicitudes de recuperación de acceso y respaldo del oficio firmado.
-- No almacena contraseñas ni tokens en claro. La evidencia se limita a 2 MiB por solicitud.

create table if not exists public.access_recovery_requests (
  id uuid primary key default gen_random_uuid(),
  folio text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete restrict,
  user_id uuid not null references public.users(id) on delete restrict,
  requested_by uuid not null references public.users(id) on delete restrict,
  approved_by uuid references public.users(id) on delete set null,
  reason text not null check (length(trim(reason)) between 8 and 500),
  status text not null default 'pending_evidence'
    check (status in ('pending_evidence','pending_approval','approved','completed','rejected','expired')),
  evidence_bytes bytea,
  evidence_mime text check (evidence_mime is null or evidence_mime in ('image/jpeg','image/png','application/pdf')),
  evidence_filename text,
  evidence_sha256 text,
  evidence_size integer check (evidence_size is null or evidence_size between 1 and 5242880),
  evidence_uploaded_at timestamptz,
  reset_token_hash text unique,
  reset_token_expires_at timestamptz,
  reset_token_used_at timestamptz,
  approved_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (evidence_bytes is null and evidence_mime is null and evidence_sha256 is null and evidence_size is null)
    or
    (evidence_bytes is not null and evidence_mime is not null and evidence_sha256 is not null and evidence_size is not null)
  )
);

create index if not exists idx_access_recovery_customer
  on public.access_recovery_requests(customer_id, created_at desc);
create index if not exists idx_access_recovery_status
  on public.access_recovery_requests(status, created_at desc);
create index if not exists idx_access_recovery_account
  on public.access_recovery_requests(account_id, created_at desc);

-- Motivo y responsable de rechazo, para completar la trazabilidad del trámite.
alter table public.access_recovery_requests add column if not exists rejection_reason text;
alter table public.access_recovery_requests add column if not exists rejected_by uuid references public.users(id) on delete set null;
alter table public.access_recovery_requests add column if not exists rejected_at timestamptz;

-- La evidencia de recuperación solo se consulta desde el servidor autorizado.
alter table public.access_recovery_requests enable row level security;
revoke all on table public.access_recovery_requests from public, anon, authenticated;
grant all on table public.access_recovery_requests to service_role;

-- Permitir fotografías móviles legibles de hasta 5 MiB.
alter table public.access_recovery_requests drop constraint if exists access_recovery_requests_evidence_size_check;
alter table public.access_recovery_requests add constraint access_recovery_requests_evidence_size_check check (evidence_size is null or evidence_size between 1 and 5242880);
