alter table public.crm_reminders drop constraint if exists crm_reminders_reminder_type_check;
alter table public.crm_reminders add constraint crm_reminders_reminder_type_check
  check (reminder_type in ('birthday','purchase_anniversary','follow_up','open_house','holiday'));
update public.contacts
set birthday = '2026-12-23'::date
where first_name = '[PLACEHOLDER CONTACT: Jamie]'
  and last_name = 'Smith'
  and lead_source = 'Synthetic development fixture';
