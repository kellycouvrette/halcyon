-- Store published and draft Living Halcyon posts in Supabase.
-- content is a JSON array of sections: { heading?, body?: string[], links?: { name, url }[] }.
create table if not exists public.blog_posts (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
    title text not null check (btrim(title) <> '' and char_length(title) <= 300),
    excerpt text not null default '' check (char_length(excerpt) <= 1000),
    content jsonb not null default '[]'::jsonb check (jsonb_typeof(content) = 'array'),
    image text,
    seo_title text check (seo_title is null or char_length(seo_title) <= 300),
    seo_description text check (seo_description is null or char_length(seo_description) <= 1000),
    status text not null default 'draft' check (status in ('draft','published','archived')),
    published_on date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint blog_posts_publish_date_check check (status <> 'published' or published_on is not null)
);
create index if not exists blog_posts_public_idx on public.blog_posts (status, published_on desc, updated_at desc);
create function public.set_blog_post_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at := statement_timestamp(); return new; end; $$;
drop trigger if exists blog_posts_updated_at on public.blog_posts;
create trigger blog_posts_updated_at before update on public.blog_posts for each row execute function public.set_blog_post_updated_at();
alter table public.blog_posts enable row level security;
revoke all on table public.blog_posts from public, anon, authenticated;
grant select, insert, update, delete on table public.blog_posts to service_role;
revoke execute on function public.set_blog_post_updated_at() from public, anon, authenticated;
