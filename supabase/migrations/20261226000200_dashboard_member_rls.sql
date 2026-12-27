-- Move ordinary dashboard reads/writes to the authenticated user's JWT.
-- This migration changes grants and policies only; it does not modify rows,
-- Storage objects, buckets, or migration history beyond recording itself.

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'property-photos' and public = false) then
    raise exception 'Expected private property-photos bucket is missing or public.';
  end if;
  if not exists (select 1 from storage.buckets where id = 'blog-images' and public = true) then
    raise exception 'Expected public blog-images bucket is missing or private.';
  end if;

  if exists (
    select 1 from pg_policies
    where (schemaname = 'public' and tablename in (
      'properties', 'property_private_details', 'property_photos', 'property_status_history',
      'property_events', 'marketing_jobs', 'contacts', 'crm_reminders', 'email_drafts',
      'google_reviews', 'google_review_requests', 'contact_milestones', 'blog_posts'
    ) and policyname not in ('dashboard_member_all', 'dashboard_public_listing_read', 'dashboard_public_cover_read', 'dashboard_public_published_read'))
      or (schemaname = 'storage' and tablename = 'objects' and policyname not in (
        'dashboard_property_photo_member_read', 'dashboard_property_photo_public_cover_read',
        'dashboard_property_photo_member_insert', 'dashboard_property_photo_member_delete',
        'dashboard_blog_image_member_insert'
      ))
  ) then
    raise exception 'Unexpected existing RLS policy found; review it before applying dashboard member policies.';
  end if;
end;
$$;

create or replace function public.is_active_dashboard_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.dashboard_users
    where user_id = (select auth.uid()) and is_active
  );
$$;
revoke all on function public.is_active_dashboard_user() from public, anon;
grant execute on function public.is_active_dashboard_user() to authenticated;

-- Authenticated dashboard member policies. The helper checks active membership
-- without allowing the user to inspect another member's dashboard_users row.
do $$
declare table_name text;
begin
  foreach table_name in array array[
    'properties', 'property_private_details', 'property_photos', 'property_events',
    'marketing_jobs', 'contacts', 'crm_reminders', 'email_drafts', 'google_reviews',
    'google_review_requests', 'contact_milestones', 'blog_posts'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists dashboard_member_all on public.%I', table_name);
    execute format(
      'create policy dashboard_member_all on public.%I for all to authenticated using ((select public.is_active_dashboard_user())) with check ((select public.is_active_dashboard_user()))',
      table_name
    );
  end loop;
end;
$$;

alter table public.property_status_history enable row level security;
drop policy if exists dashboard_member_all on public.property_status_history;
create policy dashboard_member_all on public.property_status_history
  for select to authenticated using ((select public.is_active_dashboard_user()));

-- Anonymous property access is restricted to active, explicitly visible listings.
drop policy if exists dashboard_public_listing_read on public.properties;
create policy dashboard_public_listing_read on public.properties
  for select to anon, authenticated
  using (status = 'active' and archived_at is null and website_visible);

-- Public site columns only. Authenticated dashboard members separately receive
-- table-level access through the member grant below.
grant select (
  id, street_address, unit_number, city, state, zip_code, display_address,
  listing_category, status, price, bedrooms, bathrooms, square_footage,
  description, listing_start_date, website_visible, archived_at, updated_at
) on public.properties to anon;

-- The public listing query can see only its cover photo metadata.
drop policy if exists dashboard_public_cover_read on public.property_photos;
create policy dashboard_public_cover_read on public.property_photos
  for select to anon, authenticated
  using (
    is_cover
    and exists (
      select 1 from public.properties p
      where p.id = property_photos.property_id
        and p.status = 'active' and p.archived_at is null and p.website_visible
    )
  );
grant select (property_id, storage_path, alt_text, is_cover, sort_order)
  on public.property_photos to anon;

-- Published blog rows only for the public site; private drafts remain member-only.
drop policy if exists dashboard_public_published_read on public.blog_posts;
create policy dashboard_public_published_read on public.blog_posts
  for select to anon, authenticated using (status = 'published');
grant select (id, slug, title, excerpt, content, image, seo_title, seo_description, status, published_on, updated_at)
  on public.blog_posts to anon;

-- Public listing images are still served from the existing private bucket. The
-- Storage policy only allows anonymous reads for the cover photo of a visible,
-- active listing. All other photo access requires an active dashboard member.
grant select on storage.objects to anon;
grant select, insert, delete on storage.objects to authenticated;
drop policy if exists dashboard_property_photo_member_read on storage.objects;
create policy dashboard_property_photo_member_read on storage.objects
  for select to authenticated
  using (bucket_id = 'property-photos' and (select public.is_active_dashboard_user()));
drop policy if exists dashboard_property_photo_public_cover_read on storage.objects;
create policy dashboard_property_photo_public_cover_read on storage.objects
  for select to anon
  using (
    bucket_id = 'property-photos'
    and exists (
      select 1 from public.property_photos pp
      where pp.storage_path = storage.objects.name and pp.is_cover
    )
  );
drop policy if exists dashboard_property_photo_member_insert on storage.objects;
create policy dashboard_property_photo_member_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'property-photos'
    and (select public.is_active_dashboard_user())
    and exists (
      select 1 from public.properties p
      where p.id::text = split_part(storage.objects.name, '/', 1)
    )
  );
drop policy if exists dashboard_property_photo_member_delete on storage.objects;
create policy dashboard_property_photo_member_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'property-photos'
    and (select public.is_active_dashboard_user())
    and exists (
      select 1 from public.properties p
      where p.id::text = split_part(storage.objects.name, '/', 1)
    )
  );

-- Blog images remain in the existing public bucket. Members may upload; public
-- reads are inherent to that bucket's current public setting and are documented.
drop policy if exists dashboard_blog_image_member_insert on storage.objects;
create policy dashboard_blog_image_member_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'blog-images'
    and (select public.is_active_dashboard_user())
  );

-- Grant only the operations used by ordinary dashboard modules. The daily run
-- ledger remains service-role-only; no module directly mutates it.
grant select, insert, update on public.properties, public.property_private_details to authenticated;
grant select, insert, update, delete on public.property_photos, public.property_events to authenticated;
grant select on public.property_status_history to authenticated;
grant select, insert, update on public.marketing_jobs to authenticated;
grant select, insert, update on public.contacts to authenticated;
grant select, insert, update on public.crm_reminders, public.email_drafts to authenticated;
grant select, insert, update on public.google_reviews, public.google_review_requests to authenticated;
grant select, insert, update on public.contact_milestones, public.blog_posts to authenticated;

-- Keep unauthenticated access closed except for the two intentional public reads.
revoke all on public.property_private_details, public.property_status_history, public.marketing_jobs,
  public.contacts, public.contact_types, public.contact_type_assignments, public.contact_property_links,
  public.crm_daily_runs, public.crm_reminders, public.email_drafts, public.google_reviews,
  public.google_review_requests, public.contact_milestones
  from public, anon;

