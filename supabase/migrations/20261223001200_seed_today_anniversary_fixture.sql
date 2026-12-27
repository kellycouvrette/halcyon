update public.contacts
set home_purchase_anniversary = '2026-12-23'::date
where first_name = '[PLACEHOLDER CONTACT: Jamie]'
  and last_name = 'Smith'
  and lead_source = 'Synthetic development fixture';
