create table if not exists public.google_reviews (
 id uuid primary key default gen_random_uuid(),
 external_review_id text not null unique,
 reviewer_name text not null,
 star_rating integer not null check(star_rating between 1 and 5),
 review_date date not null,
 comment text not null,
 response_status text not null default 'unanswered' check(response_status in ('unanswered','draft','approved','published')),
 response_text text,
 is_synthetic boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists google_reviews_response_idx on public.google_reviews(response_status,review_date desc);
alter table public.google_reviews enable row level security;
revoke all on public.google_reviews from anon,authenticated;
grant select,insert,update on public.google_reviews to service_role;

create table if not exists public.google_review_requests (
 id uuid primary key default gen_random_uuid(),
 contact_id uuid not null references public.contacts(id) on delete cascade,
 email_draft_id uuid references public.email_drafts(id) on delete set null,
 request_key text not null unique,
 status text not null default 'draft' check(status in ('draft','approved','sent','cancelled','failed')),
 created_at timestamptz not null default now(),
 sent_at timestamptz
);
create index if not exists google_review_requests_contact_idx on public.google_review_requests(contact_id,created_at desc);
create index if not exists google_review_requests_draft_idx on public.google_review_requests(email_draft_id);
alter table public.google_review_requests enable row level security;
revoke all on public.google_review_requests from anon,authenticated;
grant select,insert,update on public.google_review_requests to service_role;

insert into public.google_reviews(external_review_id,reviewer_name,star_rating,review_date,comment,response_status,is_synthetic)
values
 ('synthetic-review-001','Synthetic Reviewer A',5,current_date - 3,'Synthetic review fixture for dashboard verification.','unanswered',true),
 ('synthetic-review-002','Synthetic Reviewer B',4,current_date - 12,'Synthetic review fixture with a drafted response.','draft',true),
 ('synthetic-review-003','Synthetic Reviewer C',5,current_date - 28,'Synthetic review fixture already marked answered.','published',true)
on conflict(external_review_id) do nothing;
