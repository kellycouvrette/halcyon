create table if not exists public.marketing_jobs (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  output_type text not null check (output_type in ('website_listing','instagram_feed','instagram_story','facebook_post','open_house_graphic','trifold_brochure','single_page_flyer','email_announcement','newsletter_inclusion','qr_code')),
  status text not null default 'queued' check (status in ('queued','in_progress','completed','failed','cancelled')),
  selected_photo_ids uuid[] not null default '{}',
  options jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists marketing_jobs_property_created_idx on public.marketing_jobs(property_id, created_at desc);
alter table public.marketing_jobs enable row level security;
revoke all on public.marketing_jobs from anon, authenticated;
grant select, insert, update on public.marketing_jobs to service_role;
