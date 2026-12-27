-- Standardize the private event fields used by the dashboard on the
-- America/Los_Angeles timezone. IF NOT EXISTS makes this safe for the
-- development database where the initial Prompt 7 migration already included
-- these fields under the same migration version.
alter table public.property_events
    add column if not exists timezone text not null default 'America/Los_Angeles',
    add column if not exists is_public boolean not null default false;

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conrelid = 'public.property_events'::regclass
          and conname = 'property_events_timezone_check'
    ) then
        alter table public.property_events
            add constraint property_events_timezone_check
            check (timezone = 'America/Los_Angeles');
    end if;
end;
$$;
