-- Preserve each property's initial status and subsequent status changes.
create table public.property_status_history (
    id uuid primary key default gen_random_uuid(),
    property_id uuid not null references public.properties(id) on delete restrict,
    from_status text check (
        from_status is null or from_status in ('draft', 'coming_soon', 'active', 'pending', 'leased', 'sold', 'withdrawn', 'inactive')
    ),
    to_status text not null check (
        to_status in ('draft', 'coming_soon', 'active', 'pending', 'leased', 'sold', 'withdrawn', 'inactive')
    ),
    changed_at timestamptz not null default now(),
    constraint property_status_history_change_check check (from_status is distinct from to_status)
);

create index property_status_history_property_changed_idx
    on public.property_status_history (property_id, changed_at desc, id desc);

-- Seed one baseline row per existing property. Original transition history
-- predating this migration cannot be reconstructed, so record the current
-- status at its known status_changed_at/creation timestamp.
insert into public.property_status_history (property_id, from_status, to_status, changed_at)
select id, null, status, coalesce(status_changed_at, created_at)
from public.properties;

create function public.capture_property_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op = 'INSERT' then
        insert into public.property_status_history (property_id, from_status, to_status, changed_at)
        values (new.id, null, new.status, coalesce(new.status_changed_at, new.created_at, statement_timestamp()));
    elsif new.status is distinct from old.status then
        insert into public.property_status_history (property_id, from_status, to_status, changed_at)
        values (new.id, old.status, new.status, coalesce(new.status_changed_at, statement_timestamp()));
    end if;
    return new;
end;
$$;

revoke execute on function public.capture_property_status_history() from public, anon, authenticated;
create trigger properties_capture_status_history
    after insert or update of status on public.properties
    for each row execute function public.capture_property_status_history();

create table public.property_events (
    id uuid primary key default gen_random_uuid(),
    property_id uuid not null references public.properties(id) on delete restrict,
    event_type text not null check (event_type in ('open_house', 'other')),
    title text not null check (btrim(title) <> '' and char_length(title) <= 200),
    starts_at timestamptz not null,
    ends_at timestamptz,
    notes text check (notes is null or char_length(notes) <= 2000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint property_events_time_order_check check (ends_at is null or ends_at > starts_at),
    constraint property_events_no_exact_duplicate unique (property_id, event_type, starts_at)
);

create index property_events_property_start_idx
    on public.property_events (property_id, starts_at asc);

alter table public.property_status_history enable row level security;
alter table public.property_events enable row level security;
revoke all on table public.property_status_history, public.property_events from public, anon, authenticated, service_role;
grant select on table public.property_status_history to service_role;
grant select, insert, update, delete on table public.property_events to service_role;

create trigger property_events_updated_at
    before update on public.property_events
    for each row execute function public.set_property_updated_at();
