-- Enforce the application session limit at the RLS boundary too. Supabase Auth
-- time-boxed sessions require a paid plan, so direct Data API/Storage requests
-- need to check the signed JWT session_id against the original Auth session.
-- This function change modifies no database rows or Auth sessions.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'auth' and table_name = 'sessions'
      and column_name in ('id', 'user_id', 'created_at')
    group by table_schema, table_name
    having count(*) = 3
  ) then
    raise exception 'Expected auth.sessions id, user_id, and created_at columns are unavailable.';
  end if;
end;
$$;

create or replace function public.is_active_dashboard_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.dashboard_users du
    join auth.sessions s on s.user_id = du.user_id
    where du.user_id = (select auth.uid())
      and du.is_active
      and s.id::text = ((select auth.jwt()) ->> 'session_id')
      and s.created_at <= statement_timestamp()
      and s.created_at > statement_timestamp() - interval '8 hours'
  );
$$;

revoke all on function public.is_active_dashboard_user() from public, anon;
grant execute on function public.is_active_dashboard_user() to authenticated;

