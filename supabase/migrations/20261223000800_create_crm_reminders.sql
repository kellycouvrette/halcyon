create table if not exists public.crm_daily_runs (
 id uuid primary key default gen_random_uuid(), run_date date not null unique,
 started_at timestamptz not null default now(), finished_at timestamptz,
 status text not null default 'running' check(status in ('running','succeeded','failed')),
 reminder_count integer not null default 0, error text
);
create table if not exists public.crm_reminders (
 id uuid primary key default gen_random_uuid(), reminder_key text not null unique,
 reminder_type text not null check(reminder_type in ('birthday','purchase_anniversary','follow_up','open_house')),
 title text not null, due_at timestamptz not null, contact_id uuid references public.contacts(id) on delete cascade,
 property_id uuid references public.properties(id) on delete cascade, property_event_id uuid references public.property_events(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','snoozed','completed','dismissed')),
 created_at timestamptz not null default now(), completed_at timestamptz
);
create index if not exists crm_reminders_queue_idx on public.crm_reminders(status,due_at);
alter table public.crm_daily_runs enable row level security; alter table public.crm_reminders enable row level security;
revoke all on public.crm_daily_runs,public.crm_reminders from anon,authenticated;
grant select,insert,update on public.crm_daily_runs,public.crm_reminders to service_role;
