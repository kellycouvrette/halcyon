create table if not exists public.contact_types (id uuid primary key default gen_random_uuid(), name text not null unique, created_at timestamptz not null default now());
create table if not exists public.contacts (
 id uuid primary key default gen_random_uuid(), first_name text not null, last_name text not null, preferred_name text,
 email text, phone text, mailing_address text, birthday date, household_relationship text,
 purchase_sale_lease_date date, home_purchase_anniversary date, lead_source text,
 communication_preferences jsonb not null default '{}'::jsonb, email_marketing_consent boolean not null default false,
 consent_source text, consent_at timestamptz, unsubscribed boolean not null default false, suppressed boolean not null default false,
 notes text, tags text[] not null default '{}', archived_at timestamptz, last_interaction_at timestamptz,
 next_follow_up_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.contact_type_assignments (contact_id uuid not null references public.contacts(id) on delete cascade, contact_type_id uuid not null references public.contact_types(id) on delete restrict, primary key(contact_id,contact_type_id));
create table if not exists public.contact_property_links (contact_id uuid not null references public.contacts(id) on delete cascade, property_id uuid not null references public.properties(id) on delete cascade, relationship text, primary key(contact_id,property_id));
create index if not exists contacts_name_idx on public.contacts(last_name,first_name);
create index if not exists contacts_active_idx on public.contacts(archived_at) where archived_at is null;
alter table public.contact_types enable row level security; alter table public.contacts enable row level security; alter table public.contact_type_assignments enable row level security; alter table public.contact_property_links enable row level security;
revoke all on public.contact_types,public.contacts,public.contact_type_assignments,public.contact_property_links from anon,authenticated;
grant select,insert,update,delete on public.contact_types,public.contacts,public.contact_type_assignments,public.contact_property_links to service_role;
insert into public.contact_types(name) values ('Past buyer'),('Past seller'),('Prospective buyer'),('Prospective seller'),('Property owner / landlord'),('Tenant'),('Vendor'),('Referral partner'),('Other') on conflict(name) do nothing;
insert into public.contacts(first_name,last_name,preferred_name,lead_source,notes,tags)
select f.first_name,f.last_name,f.preferred_name,f.lead_source,f.notes,f.tags from (values
 ('[PLACEHOLDER CONTACT: Jamie]','Smith','Jamie','Synthetic development fixture','Synthetic placeholder. Do not contact.',array['synthetic','example']::text[]),
 ('[PLACEHOLDER CONTACT: Taylor and Morgan]','Lee','Taylor and Morgan','Synthetic development fixture','Synthetic household placeholder. Do not contact.',array['synthetic','household']::text[]),
 ('[PLACEHOLDER CONTACT: Alex]','Rivera','Alex','Synthetic development fixture','Synthetic placeholder. Do not contact.',array['synthetic','example']::text[])
) f(first_name,last_name,preferred_name,lead_source,notes,tags) where not exists(select 1 from public.contacts c where c.first_name=f.first_name and c.last_name=f.last_name and c.lead_source=f.lead_source);
