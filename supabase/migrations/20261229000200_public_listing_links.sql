-- Allow the public site to read an optional external listing URL on visible
-- properties. This is intentionally additive and does not change row access.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'properties' and column_name = 'external_listing_url'
  ) then
    execute 'grant select (external_listing_url) on public.properties to anon';
  elsif exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'properties' and column_name = 'external_listing_link'
  ) then
    execute 'grant select (external_listing_link) on public.properties to anon';
  elsif exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'properties' and column_name = 'zillow_url'
  ) then
    execute 'grant select (zillow_url) on public.properties to anon';
  end if;
end $$;
