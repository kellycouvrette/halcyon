-- INSERT ... RETURNING also checks the SELECT policy. A STABLE helper that
-- re-queries calendar_events can use a snapshot that does not yet contain the
-- newly inserted row. The organizer check is equivalent for existing rows and
-- makes the new row visible to its organizer without a second table lookup.
drop policy if exists calendar_event_select on public.calendar_events;
create policy calendar_event_select on public.calendar_events for select to authenticated
  using (
    (select public.is_active_dashboard_user())
    and (
      organizer_id = (select auth.uid())
      or public.calendar_can_view_event(id)
    )
  );
