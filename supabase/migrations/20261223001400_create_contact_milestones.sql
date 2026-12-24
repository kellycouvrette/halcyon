create table if not exists public.contact_milestones (
 id uuid primary key default gen_random_uuid(),
 contact_id uuid not null references public.contacts(id) on delete cascade,
 property_id uuid references public.properties(id) on delete set null,
 milestone_type text not null check(milestone_type in ('buyer_closing','seller_closing','tenant_lease_start','owner_lease_up')),
 milestone_date date not null,
 review_request_eligible boolean not null default true,
 source text not null default 'manual' check(source in ('manual','imported','synthetic')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists contact_milestones_unique_idx
 on public.contact_milestones(contact_id,milestone_type,milestone_date,coalesce(property_id,'00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists contact_milestones_contact_idx on public.contact_milestones(contact_id,milestone_date desc);
create index if not exists contact_milestones_due_idx on public.contact_milestones(review_request_eligible,milestone_date);
alter table public.contact_milestones enable row level security;
revoke all on public.contact_milestones from anon,authenticated;
grant select,insert,update on public.contact_milestones to service_role;
create trigger contact_milestones_updated_at
 before update on public.contact_milestones
 for each row execute function public.set_property_updated_at();

alter table public.crm_reminders drop constraint if exists crm_reminders_reminder_type_check;
alter table public.crm_reminders add constraint crm_reminders_reminder_type_check
 check(reminder_type in ('birthday','purchase_anniversary','follow_up','open_house','holiday','review_request'));
alter table public.crm_reminders add column if not exists source_milestone_id uuid references public.contact_milestones(id) on delete set null;
create unique index if not exists crm_reminders_source_milestone_idx on public.crm_reminders(source_milestone_id) where source_milestone_id is not null;

insert into public.contact_milestones(contact_id,milestone_type,milestone_date,review_request_eligible,source)
select c.id,'buyer_closing',current_date - 7,true,'synthetic'
from public.contacts c
where c.first_name='[PLACEHOLDER CONTACT: Jamie]' and c.last_name='Smith' and c.lead_source='Synthetic development fixture'
  and not exists(select 1 from public.contact_milestones m where m.contact_id=c.id and m.milestone_type='buyer_closing' and m.source='synthetic');
insert into public.contact_milestones(contact_id,milestone_type,milestone_date,review_request_eligible,source)
select c.id,'tenant_lease_start',current_date - 14,true,'synthetic'
from public.contacts c
where c.first_name='[PLACEHOLDER CONTACT: Taylor and Morgan]' and c.last_name='Lee' and c.lead_source='Synthetic development fixture'
  and not exists(select 1 from public.contact_milestones m where m.contact_id=c.id and m.milestone_type='tenant_lease_start' and m.source='synthetic');
