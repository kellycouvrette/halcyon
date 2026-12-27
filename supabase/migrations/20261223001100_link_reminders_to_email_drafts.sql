alter table public.crm_reminders add column if not exists email_draft_id uuid references public.email_drafts(id) on delete set null;
create index if not exists crm_reminders_email_draft_idx on public.crm_reminders(email_draft_id);
