create table if not exists public.property_photos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  alt_text text not null check (char_length(alt_text) <= 300),
  usage_notes text check (usage_notes is null or char_length(usage_notes) <= 2000),
  sort_order integer not null default 0 check (sort_order >= 0),
  is_cover boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists property_photos_property_order_idx
  on public.property_photos (property_id, sort_order, created_at);

create unique index if not exists property_photos_one_cover_idx
  on public.property_photos (property_id) where is_cover;

alter table public.property_photos enable row level security;
revoke all on public.property_photos from anon, authenticated;
grant select, insert, update, delete on public.property_photos to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos', 'property-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp']::text[])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.touch_property_photos_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists property_photos_updated_at on public.property_photos;
create trigger property_photos_updated_at before update on public.property_photos
for each row execute function public.touch_property_photos_updated_at();
