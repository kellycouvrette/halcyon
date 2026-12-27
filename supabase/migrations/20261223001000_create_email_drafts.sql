create table if not exists public.email_drafts (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 300),
  body_html text not null check (char_length(body_html) between 1 and 100000),
  recipients jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','approved','sending','sent','failed','cancelled')),
  approved_at timestamptz,
  sent_at timestamptz,
  resend_message_id text,
  error text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists email_drafts_status_idx on public.email_drafts(status,created_at desc);
alter table public.email_drafts enable row level security;
revoke all on public.email_drafts from anon,authenticated;
grant select,insert,update on public.email_drafts to service_role;
