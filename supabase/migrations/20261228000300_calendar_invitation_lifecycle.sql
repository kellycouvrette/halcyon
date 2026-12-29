-- Additive invitation lifecycle support. Existing attendee rows remain active.
alter table public.calendar_attendees add column removed_at timestamptz;

drop index public.calendar_attendee_user_unique;
drop index public.calendar_attendee_email_unique;
create unique index calendar_attendee_user_unique on public.calendar_attendees(event_id,user_id)
  where user_id is not null and removed_at is null;
create unique index calendar_attendee_email_unique on public.calendar_attendees(event_id,lower(external_email))
  where external_email is not null and removed_at is null;

create or replace function public.calendar_can_view_event(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.is_active_dashboard_user()) and exists (
    select 1 from public.calendar_events e where e.id = p_event_id and (
      e.organizer_id = (select auth.uid())
      or exists (select 1 from public.calendar_attendees a
        where a.event_id = e.id and a.user_id = (select auth.uid())
          and (a.removed_at is null or a.cancellation_seen_at is null))
      or ((select public.calendar_role()) in ('owner','admin') and (
        exists (select 1 from public.dashboard_users du
          where du.user_id = e.organizer_id and du.is_active and du.role in ('member','admin'))
        or exists (select 1 from public.calendar_attendees a
          join public.dashboard_users du on du.user_id = a.user_id
          where a.event_id = e.id and a.removed_at is null
            and a.response_status in ('accepted','assigned')
            and du.is_active and du.role in ('member','admin'))
      ))
    )
  )
$$;

create or replace function public.calendar_attendee_before_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.invited_by = auth.uid();
  new.response_status = case when new.mode = 'assigned' then 'assigned' else 'pending' end;
  new.responded_at = null;
  new.cancellation_seen_at = null;
  new.removed_at = null;
  new.created_at = now();
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.calendar_attendee_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.event_id is distinct from old.event_id
    or new.user_id is distinct from old.user_id or new.external_email is distinct from old.external_email
    or new.mode is distinct from old.mode or new.invited_by is distinct from old.invited_by
    or new.contact_id is distinct from old.contact_id or new.created_at is distinct from old.created_at then
    raise exception 'Attendee identity and invitation mode cannot be changed.';
  end if;
  if new.removed_at is distinct from old.removed_at then
    if old.removed_at is not null or new.removed_at is null
      or not public.calendar_can_manage_event(old.event_id) then
      raise exception 'Only the organizer can remove an active attendee.';
    end if;
    new.removed_at = now();
  end if;
  if new.response_status is distinct from old.response_status then
    if old.removed_at is not null or old.mode <> 'invited' or old.response_status <> 'pending'
      or new.response_status not in ('accepted','declined')
      or (old.user_id is not null and old.user_id is distinct from auth.uid())
      or (old.user_id is null and not public.calendar_can_manage_event(old.event_id)) then
      raise exception 'This invitation cannot be answered by this user.';
    end if;
    if not exists (select 1 from public.calendar_events e
      where e.id = old.event_id and e.status = 'active') then
      raise exception 'Cannot respond to a canceled event.';
    end if;
    new.responded_at = now();
  else
    new.responded_at = old.responded_at;
  end if;
  if new.cancellation_seen_at is distinct from old.cancellation_seen_at then
    if old.user_id is distinct from auth.uid() or old.cancellation_seen_at is not null
      or (old.removed_at is null and not exists (select 1 from public.calendar_events e
        where e.id = old.event_id and e.status = 'canceled')) then
      raise exception 'This cancellation notice cannot be acknowledged.';
    end if;
    new.cancellation_seen_at = now();
  else
    new.cancellation_seen_at = old.cancellation_seen_at;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

grant update(removed_at,cancellation_seen_at) on public.calendar_attendees to authenticated;
revoke delete on public.calendar_attendees from authenticated;
drop policy calendar_attendee_delete_organizer on public.calendar_attendees;
drop policy calendar_attendee_update_self on public.calendar_attendees;
create policy calendar_attendee_update_self on public.calendar_attendees for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_dashboard_user()))
  with check (user_id = (select auth.uid()) and (select public.is_active_dashboard_user()));
create policy calendar_attendee_update_organizer on public.calendar_attendees for update to authenticated
  using (public.calendar_can_manage_event(event_id))
  with check (public.calendar_can_manage_event(event_id));
