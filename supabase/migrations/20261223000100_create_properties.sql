-- Initial property foundation. Apply once to each development database.
create table public.properties (
    id uuid primary key default gen_random_uuid(),
    street_address text not null check (btrim(street_address) <> ''),
    unit_number text,
    city text not null check (btrim(city) <> ''),
    state text not null check (btrim(state) <> ''),
    zip_code text not null check (btrim(zip_code) <> ''),
    display_address text,
    property_type text,
    listing_category text not null check (listing_category in ('sale', 'rental')),
    status text not null default 'draft' check (
        status in ('draft', 'coming_soon', 'active', 'pending', 'leased', 'sold', 'withdrawn', 'inactive')
    ),
    price numeric(12, 2) check (price >= 0 and price <= 9999999999.99),
    bedrooms integer check (bedrooms >= 0),
    bathrooms numeric(5, 2) check (bathrooms >= 0 and bathrooms <= 999.99),
    square_footage integer check (square_footage > 0),
    description text,
    listing_start_date date,
    website_visible boolean not null default false,
    status_changed_at timestamptz not null default now(),
    archived_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint properties_archive_check check (
        archived_at is null or (status = 'inactive' and not website_visible)
    )
);

-- Internal data is separated from fields that may eventually be published.
-- The primary key also enforces at most one private record per property.
create table public.property_private_details (
    property_id uuid primary key references public.properties(id) on delete restrict,
    nickname text,
    internal_notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index properties_current_listing_idx
    on public.properties (listing_category, status, updated_at desc)
    where archived_at is null;

create function public.set_property_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := statement_timestamp();
    return new;
end;
$$;

create function public.set_property_status_changed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.status is distinct from old.status then
        new.status_changed_at := statement_timestamp();
    else
        new.status_changed_at := old.status_changed_at;
    end if;
    return new;
end;
$$;

create trigger properties_updated_at
    before update on public.properties
    for each row execute function public.set_property_updated_at();

create trigger properties_status_changed_at
    before update on public.properties
    for each row execute function public.set_property_status_changed_at();

create trigger property_private_details_updated_at
    before update on public.property_private_details
    for each row execute function public.set_property_updated_at();

-- Current dashboard sessions are verified by Next.js, not by Supabase Auth.
-- Browser roles have no access. The service role is reserved for authorized
-- server operations; it bypasses RLS and must never be exposed to the browser.
alter table public.properties enable row level security;
alter table public.property_private_details enable row level security;

revoke all on table public.properties, public.property_private_details
    from public, anon, authenticated, service_role;
grant select, insert, update on table public.properties, public.property_private_details
    to service_role;

revoke execute on function public.set_property_updated_at()
    from public, anon, authenticated;
revoke execute on function public.set_property_status_changed_at()
    from public, anon, authenticated;
