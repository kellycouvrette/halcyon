-- Run against a development database after migrations 001 and 004.
-- One atomic DO statement is used for Supabase CLI compatibility. On success,
-- explicitly clean up all synthetic rows; on failure PostgreSQL rolls back the
-- entire statement.
do $$
declare
    table_name text;
    browser_role text;
    test_property_id uuid;
    history_count integer;
    created_event_id uuid;
    event_start timestamptz := timestamptz '2026-07-01 19:00:00+00';
begin
    foreach table_name in array array['property_status_history', 'property_events'] loop
        if not exists (
            select 1 from pg_class c
            join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relname = table_name and c.relrowsecurity
        ) then
            raise exception 'RLS is missing on %', table_name;
        end if;
        foreach browser_role in array array['anon', 'authenticated'] loop
            if has_table_privilege(browser_role, 'public.' || table_name, 'SELECT, INSERT, UPDATE, DELETE') then
                raise exception '% has unintended access to %', browser_role, table_name;
            end if;
        end loop;
    end loop;
    insert into public.properties (street_address, city, state, zip_code, listing_category)
    values ('[TEST] 456 Event Lane', 'Example City', 'CA', '00000', 'sale')
    returning id into test_property_id;

    select count(*) into history_count from public.property_status_history
    where property_status_history.property_id = test_property_id;
    if history_count <> 1 or not exists (
        select 1 from public.property_status_history
        where property_status_history.property_id = test_property_id
          and from_status is null and to_status = 'draft'
    ) then
        raise exception 'Initial property status was not recorded';
    end if;

    update public.properties set description = '[TEST] no status change' where id = test_property_id;
    select count(*) into history_count from public.property_status_history
    where property_status_history.property_id = test_property_id;
    if history_count <> 1 then raise exception 'Unchanged status created a history entry'; end if;

    update public.properties set status = 'active' where id = test_property_id;
    if not exists (
        select 1 from public.property_status_history
        where property_status_history.property_id = test_property_id
          and from_status = 'draft' and to_status = 'active'
    ) then raise exception 'Status transition was not recorded'; end if;

    begin
        update public.properties set status = 'not_a_status' where id = test_property_id;
        raise exception 'Invalid status was accepted';
    exception when check_violation then null;
    end;

    insert into public.property_events (property_id, event_type, title, starts_at, ends_at, timezone, notes, is_public)
    values (test_property_id, 'open_house', 'Open House', event_start, event_start + interval '2 hours', 'America/Los_Angeles', '[TEST] event note', false)
    returning id into created_event_id;
    if not exists (
        select 1 from public.property_events
        where id = created_event_id and property_id = test_property_id and ends_at > starts_at
          and timezone = 'America/Los_Angeles' and not is_public
    ) then raise exception 'Valid open house was not saved'; end if;

    begin
        insert into public.property_events (property_id, event_type, title, starts_at)
        values (test_property_id, 'open_house', 'Duplicate', event_start);
        raise exception 'Duplicate event was accepted';
    exception when unique_violation then null;
    end;

    begin
        insert into public.property_events (property_id, event_type, title, starts_at, ends_at)
        values (test_property_id, 'other', 'Bad time range', event_start, event_start);
        raise exception 'Non-positive event time range was accepted';
    exception when check_violation then null;
    end;

    if (event_start at time zone 'America/Los_Angeles') <> timestamp '2026-07-01 12:00:00' then
        raise exception 'Pacific event-time conversion did not use the requested timezone';
    end if;

    delete from public.property_events where property_id = test_property_id;
    delete from public.property_status_history where property_id = test_property_id;
    delete from public.properties where id = test_property_id;
end;
$$;
