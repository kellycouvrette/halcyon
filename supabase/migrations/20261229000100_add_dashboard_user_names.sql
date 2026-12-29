-- Optional profile names for dashboard members. Existing memberships remain valid.
alter table public.dashboard_users
  add column if not exists first_name text,
  add column if not exists last_name text;

alter table public.dashboard_users
  drop constraint if exists dashboard_users_first_name_check,
  drop constraint if exists dashboard_users_last_name_check;
alter table public.dashboard_users
  add constraint dashboard_users_first_name_check
    check (first_name is null or length(btrim(first_name)) between 1 and 80),
  add constraint dashboard_users_last_name_check
    check (last_name is null or length(btrim(last_name)) between 1 and 80);

grant update(first_name,last_name) on public.dashboard_users to authenticated;
grant select(first_name,last_name) on public.dashboard_users to authenticated;
drop policy if exists dashboard_users_update_self on public.dashboard_users;
create policy dashboard_users_update_self on public.dashboard_users for update to authenticated
  using (user_id = (select auth.uid()) and is_active)
  with check (user_id = (select auth.uid()) and is_active);
