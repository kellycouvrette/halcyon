create table if not exists public.dashboard_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dashboard_users_active_idx
  on public.dashboard_users (is_active, role);

alter table public.dashboard_users enable row level security;
revoke all on public.dashboard_users from public, anon, authenticated;
grant select on public.dashboard_users to authenticated;
grant select, insert, update, delete on public.dashboard_users to service_role;

create policy dashboard_users_read_self
  on public.dashboard_users for select to authenticated
  using (user_id = (select auth.uid()) and is_active);

create or replace function public.set_dashboard_user_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists dashboard_users_updated_at on public.dashboard_users;
create trigger dashboard_users_updated_at before update on public.dashboard_users
  for each row execute function public.set_dashboard_user_updated_at();
