-- Additive calendar foundation. No existing rows, buckets, or policies are removed.
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null default auth.uid() references public.dashboard_users(user_id),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text check (description is null or length(description) <= 5000),
  location text check (location is null or length(location) <= 500),
  category text not null default 'other' check (category in (
    'client_meeting','property_showing','open_house','property_inspection',
    'maintenance_appointment','closing','lease_related','office_meeting',
    'personal_reminder','other')),
  all_day boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  start_date date,
  end_date date,
  timezone text not null default 'America/Los_Angeles' check (timezone = 'America/Los_Angeles'),
  property_id uuid references public.properties(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  status text not null default 'active' check (status in ('active','canceled')),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  canceled_at timestamptz,
  constraint calendar_event_time_check check (
    (all_day and starts_at is null and ends_at is null and start_date is not null and end_date > start_date)
    or (not all_day and start_date is null and end_date is null and starts_at is not null and ends_at > starts_at)
  )
);
create index calendar_events_organizer_idx on public.calendar_events(organizer_id, status, starts_at);
create index calendar_events_timed_idx on public.calendar_events(starts_at) where all_day = false;
create index calendar_events_allday_idx on public.calendar_events(start_date) where all_day = true;

create table public.calendar_attendees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  user_id uuid references public.dashboard_users(user_id),
  contact_id uuid references public.contacts(id) on delete set null,
  external_email text,
  mode text not null check (mode in ('invited','assigned')),
  response_status text not null default 'pending' check (response_status in ('pending','accepted','declined','assigned')),
  invited_by uuid not null default auth.uid() references public.dashboard_users(user_id),
  responded_at timestamptz,
  cancellation_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_attendee_identity_check check (
    (user_id is not null and external_email is null)
    or (user_id is null and external_email is not null and length(external_email) <= 254
      and external_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
  ),
  constraint calendar_attendee_mode_check check (
    (mode = 'assigned' and user_id is not null and response_status = 'assigned')
    or (mode = 'invited' and response_status in ('pending','accepted','declined'))
  )
);
create unique index calendar_attendee_user_unique on public.calendar_attendees(event_id,user_id) where user_id is not null;
create unique index calendar_attendee_email_unique on public.calendar_attendees(event_id,lower(external_email)) where external_email is not null;
create index calendar_attendee_user_idx on public.calendar_attendees(user_id,response_status);
create index calendar_attendee_event_idx on public.calendar_attendees(event_id);

create table public.calendar_invitation_deliveries (
  id uuid primary key default gen_random_uuid(),
  attendee_id uuid not null references public.calendar_attendees(id) on delete cascade,
  event_revision integer not null check (event_revision > 0),
  message_kind text not null check (message_kind in ('invitation','update','cancellation')),
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  resend_message_id text,
  error_code text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique(attendee_id,event_revision,message_kind)
);

-- The active-member lookup exposes only identity, email, and role to other active members.
drop policy if exists dashboard_users_calendar_lookup on public.dashboard_users;
create policy dashboard_users_calendar_lookup on public.dashboard_users for select to authenticated
  using (is_active and (select public.is_active_dashboard_user()));
revoke select on public.dashboard_users from authenticated;
grant select(user_id,email,role,is_active) on public.dashboard_users to authenticated;

create function public.calendar_role()
returns text language sql stable security definer set search_path = '' as $$
  select du.role from public.dashboard_users du
  where du.user_id = (select auth.uid()) and du.is_active
    and (select public.is_active_dashboard_user())
$$;
revoke all on function public.calendar_role() from public,anon;
grant execute on function public.calendar_role() to authenticated;

-- Security-definer lookups avoid recursive event/attendee RLS evaluation.
create function public.calendar_can_view_event(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.is_active_dashboard_user()) and exists (
    select 1 from public.calendar_events e
    where e.id = p_event_id and (
      e.organizer_id = (select auth.uid())
      or exists (select 1 from public.calendar_attendees a
        where a.event_id = e.id and a.user_id = (select auth.uid()))
      or ((select public.calendar_role()) in ('owner','admin') and (
        exists (select 1 from public.dashboard_users du
          where du.user_id = e.organizer_id and du.is_active and du.role in ('member','admin'))
        or exists (select 1 from public.calendar_attendees a
          join public.dashboard_users du on du.user_id = a.user_id
          where a.event_id = e.id and a.response_status in ('accepted','assigned')
            and du.is_active and du.role in ('member','admin'))
      ))
    )
  )
$$;
revoke all on function public.calendar_can_view_event(uuid) from public,anon;
grant execute on function public.calendar_can_view_event(uuid) to authenticated;

create function public.calendar_can_manage_event(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.is_active_dashboard_user()) and exists (
    select 1 from public.calendar_events e
    where e.id = p_event_id and e.organizer_id = (select auth.uid())
  )
$$;
revoke all on function public.calendar_can_manage_event(uuid) from public,anon;
grant execute on function public.calendar_can_manage_event(uuid) to authenticated;

create function public.calendar_attendee_insert_allowed(p_event_id uuid,p_user_id uuid,p_email text,p_mode text,p_status text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.calendar_can_manage_event(p_event_id))
    and exists (select 1 from public.calendar_events e where e.id = p_event_id and e.status = 'active')
    and (p_mode <> 'assigned' or (select public.calendar_role()) in ('owner','admin'))
    and (p_user_id is null or exists (select 1 from public.dashboard_users du
      where du.user_id = p_user_id and du.is_active and du.user_id <> (select auth.uid())))
    and (p_email is null or not exists (select 1 from public.dashboard_users du
      where lower(du.email) = lower(p_email)))
    and ((p_mode = 'assigned' and p_status = 'assigned') or (p_mode = 'invited' and p_status = 'pending'))
$$;
revoke all on function public.calendar_attendee_insert_allowed(uuid,uuid,text,text,text) from public,anon;
grant execute on function public.calendar_attendee_insert_allowed(uuid,uuid,text,text,text) to authenticated;

create function public.calendar_event_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.organizer_id is distinct from old.organizer_id
    or new.created_at is distinct from old.created_at then
    raise exception 'Calendar identity and creation time cannot be changed.';
  end if;
  if old.status = 'canceled' then raise exception 'Canceled events cannot be changed.'; end if;
  new.updated_at = now();
  new.revision = old.revision + 1;
  if new.status = 'canceled' then new.canceled_at = now();
  else new.canceled_at = null; end if;
  return new;
end;
$$;
create function public.calendar_event_before_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.organizer_id = auth.uid();
  new.status = 'active';
  new.revision = 1;
  new.created_at = now();
  new.updated_at = now();
  new.canceled_at = null;
  return new;
end;
$$;
create trigger calendar_event_before_insert before insert on public.calendar_events
  for each row execute function public.calendar_event_before_insert();
create trigger calendar_event_before_update before update on public.calendar_events
  for each row execute function public.calendar_event_before_update();

create function public.calendar_attendee_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.event_id is distinct from old.event_id or new.user_id is distinct from old.user_id
    or new.external_email is distinct from old.external_email or new.mode is distinct from old.mode
    or new.invited_by is distinct from old.invited_by or new.contact_id is distinct from old.contact_id
    or new.created_at is distinct from old.created_at then
    raise exception 'Attendee identity and invitation mode cannot be changed.';
  end if;
  if new.response_status is distinct from old.response_status then
    if old.mode <> 'invited' or old.user_id is distinct from auth.uid()
      or old.response_status <> 'pending' or new.response_status not in ('accepted','declined') then
      raise exception 'Only the internal invitee can respond.';
    end if;
    if not exists (select 1 from public.calendar_events e where e.id = old.event_id and e.status = 'active') then
      raise exception 'Cannot respond to a canceled event.';
    end if;
    new.responded_at = now();
  end if;
  new.cancellation_seen_at = old.cancellation_seen_at;
  if new.response_status is not distinct from old.response_status then new.responded_at = old.responded_at; end if;
  new.updated_at = now();
  return new;
end;
$$;
create function public.calendar_attendee_before_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.invited_by = auth.uid();
  new.response_status = case when new.mode = 'assigned' then 'assigned' else 'pending' end;
  new.responded_at = null;
  new.cancellation_seen_at = null;
  new.created_at = now();
  new.updated_at = now();
  return new;
end;
$$;
create trigger calendar_attendee_before_insert before insert on public.calendar_attendees
  for each row execute function public.calendar_attendee_before_insert();
create trigger calendar_attendee_before_update before update on public.calendar_attendees
  for each row execute function public.calendar_attendee_before_update();

alter table public.calendar_events enable row level security;
alter table public.calendar_attendees enable row level security;
alter table public.calendar_invitation_deliveries enable row level security;
revoke all on public.calendar_events,public.calendar_attendees,public.calendar_invitation_deliveries from public,anon,authenticated;
grant select,insert,update on public.calendar_events to authenticated;
grant select,insert,delete on public.calendar_attendees to authenticated;
grant update(response_status) on public.calendar_attendees to authenticated;
grant select on public.calendar_invitation_deliveries to authenticated;
grant select, insert, update, delete on public.calendar_events, public.calendar_attendees, public.calendar_invitation_deliveries to service_role;

create policy calendar_event_select on public.calendar_events for select to authenticated
  using ((select public.is_active_dashboard_user()) and public.calendar_can_view_event(id));
create policy calendar_event_insert on public.calendar_events for insert to authenticated
  with check ((select public.is_active_dashboard_user()) and organizer_id = (select auth.uid()));
create policy calendar_event_update on public.calendar_events for update to authenticated
  using (public.calendar_can_manage_event(id)) with check (organizer_id = (select auth.uid()));
create policy calendar_attendee_select on public.calendar_attendees for select to authenticated
  using (
    public.calendar_can_manage_event(event_id)
    or (user_id = (select auth.uid()) and (select public.is_active_dashboard_user()))
    or (user_id is not null and (select public.calendar_role()) in ('owner','admin')
      and exists (select 1 from public.dashboard_users du
        where du.user_id = calendar_attendees.user_id and du.is_active and du.role in ('member','admin'))
      and public.calendar_can_view_event(event_id))
  );
create policy calendar_attendee_insert on public.calendar_attendees for insert to authenticated
  with check (invited_by = (select auth.uid()) and public.calendar_attendee_insert_allowed(event_id,user_id,external_email,mode,response_status));
create policy calendar_attendee_update_self on public.calendar_attendees for update to authenticated
  using (user_id = (select auth.uid()) and mode = 'invited' and (select public.is_active_dashboard_user()))
  with check (user_id = (select auth.uid()) and mode = 'invited' and (select public.is_active_dashboard_user()));
create policy calendar_attendee_delete_organizer on public.calendar_attendees for delete to authenticated
  using (public.calendar_can_manage_event(event_id));
create policy calendar_delivery_select on public.calendar_invitation_deliveries for select to authenticated
  using (exists (select 1 from public.calendar_attendees a
    where a.id = attendee_id and public.calendar_can_manage_event(a.event_id)));
