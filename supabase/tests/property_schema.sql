-- Run against a development database after the migration. All fixture changes
-- are rolled back. Any failed assertion raises an error.
begin;

do $$
declare
    table_name text;
    browser_role text;
begin
    foreach table_name in array array['properties', 'property_private_details'] loop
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

        if has_table_privilege('service_role', 'public.' || table_name, 'DELETE') then
            raise exception 'Service role can hard-delete %', table_name;
        end if;
    end loop;
end;
$$;

set local role service_role;

do $$
declare
    property public.properties%rowtype;
    original_created_at timestamptz;
    original_status_changed_at timestamptz;
    previous_updated_at timestamptz := '2020-01-01T00:00:00Z';
begin
    insert into public.properties (
        street_address, city, state, zip_code, listing_category, price,
        bedrooms, bathrooms, square_footage, listing_start_date,
        updated_at, status_changed_at
    ) values (
        '[TEST] 123 Example Street', 'Example City', 'CA', '00000', 'sale',
        123456.78, 3, 2.50, 1500, date '2026-12-23',
        previous_updated_at, previous_updated_at
    ) returning * into property;

    if property.status <> 'draft' or property.website_visible or property.archived_at is not null
        or property.price <> 123456.78 or property.listing_start_date <> date '2026-12-23' then
        raise exception 'Unexpected initial property values';
    end if;
    original_created_at := property.created_at;
    original_status_changed_at := property.status_changed_at;

    insert into public.property_private_details (property_id, internal_notes)
        values (property.id, '[TEST] Internal note');

    begin
        insert into public.property_private_details (property_id) values (property.id);
        raise exception 'Duplicate private record was accepted';
    exception when unique_violation then null;
    end;

    begin
        insert into public.property_private_details (property_id) values (gen_random_uuid());
        raise exception 'Orphan private record was accepted';
    exception when foreign_key_violation then null;
    end;

    update public.properties set description = '[TEST] Updated description'
        where id = property.id returning * into property;
    if property.updated_at <= previous_updated_at or property.created_at <> original_created_at
        or property.status_changed_at <> original_status_changed_at then
        raise exception 'Unexpected timestamps after ordinary edit';
    end if;

    update public.properties set listing_category = 'rental', status = 'active', price = 2450.50
        where id = property.id returning * into property;
    if property.status <> 'active' or property.listing_category <> 'rental'
        or property.status_changed_at <= original_status_changed_at or property.price <> 2450.50 then
        raise exception 'Unexpected values after listing edit';
    end if;

    begin
        update public.properties set price = -1 where id = property.id;
        raise exception 'Negative price was accepted';
    exception when check_violation then null;
    end;

    begin
        update public.properties set listing_category = 'invalid' where id = property.id;
        raise exception 'Invalid listing category was accepted';
    exception when check_violation then null;
    end;

    begin
        update public.properties set status = 'invalid' where id = property.id;
        raise exception 'Invalid status was accepted';
    exception when check_violation then null;
    end;

    begin
        update public.properties set street_address = ' ' where id = property.id;
        raise exception 'Blank street address was accepted';
    exception when check_violation then null;
    end;

    begin
        update public.properties set archived_at = now() where id = property.id;
        raise exception 'Active property was archived without changing its status';
    exception when check_violation then null;
    end;

    update public.properties set status = 'inactive', archived_at = now(), website_visible = false
        where id = property.id returning * into property;
    if property.archived_at is null or property.status <> 'inactive' or property.website_visible
        or not exists (select 1 from public.property_private_details where property_id = property.id) then
        raise exception 'Archiving did not preserve the property and its private record';
    end if;

    begin
        update public.properties set website_visible = true where id = property.id;
        raise exception 'Archived property was marked visible';
    exception when check_violation then null;
    end;

    if (timestamptz '2026-07-01 19:00:00+00' at time zone 'America/Los_Angeles') <> timestamp '2026-07-01 12:00:00'
        or (timestamptz '2026-12-01 20:00:00+00' at time zone 'America/Los_Angeles') <> timestamp '2026-12-01 12:00:00' then
        raise exception 'Pacific timezone conversion failed';
    end if;
end;
$$;

reset role;
rollback;

select 'Property schema checks passed' as result;
