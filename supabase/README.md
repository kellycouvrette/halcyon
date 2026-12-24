# Halcyon development database

The database is the approved Supabase-hosted PostgreSQL project on the free
tier. Keep the development project separate from production and use synthetic
records until production authentication and authorization have been verified.
The website still uses `lib/site-data.ts`; no public listing data is migrated
or published in Prompt 4.

## Initial schema

| Table | Purpose |
| --- | --- |
| `public.properties` | One property record with identity, address, category, status, price/rent, bedrooms, bathrooms, square footage, description, listing date, visibility flag and timestamps. |
| `public.property_private_details` | Optional one-to-one record containing the property's internal nickname and notes. Its primary key is a foreign key to `properties.id`. |
| `public.property_status_history` | Append-only status transitions, including a baseline status row for existing properties and automatic rows for future changes. |
| `public.property_events` | Dated property events such as open houses, with exact-duplicate prevention. |

Both tables have UUID-based keys. The foreign key restricts deletion of the
parent while private details exist. The partial listing index supports active
workspace queries by category and status, excluding archived records. Addresses
are not unique because units, address variations, and repeated listings may
legitimately share an address. Duplicate detection can be handled when creating
properties in the next step.

New properties default to `draft` and `website_visible = false`. `sale` and
`rental` are the initial categories. The eight status values match the brief.
Archive a property by setting its status to `inactive`, setting `archived_at`,
and clearing `website_visible` in the same update. Archive constraints preserve
this state. The service role has no hard-delete grant on either table.

Prices use `numeric(12, 2)` in US dollars, interpreted as asking price for sales
and monthly rent for rentals. Unknown price and specifications can be null.
Calendar dates use `date`. Event and audit timestamps use `timestamptz` and
are displayed in `America/Los_Angeles` by future UI code. Update triggers
maintain `updated_at` and `status_changed_at`.

All records are private at this stage. RLS is enabled with no browser policies,
and table privileges are revoked from `anon` and `authenticated`. The server
may use the Supabase secret key only after checking the dashboard session.
The secret key maps to `service_role`, which bypasses RLS. A future public endpoint must explicitly select approved
fields and enforce publication state; the visibility flag alone does not publish
anything. Internal notes remain in their own table.

Photo metadata, property contacts, lookup provenance, and other module-specific
tables are added in their respective prompts.

Prompt 6 adds `property_photos` metadata only after the migration is applied. The
corresponding Supabase Storage bucket must be created as a private bucket named
`property-photos` before uploads are enabled. Storage paths must be scoped under
the property UUID; deleting a database association must not delete unrelated
objects. The current development credential boundary remains in force until
authenticated RLS is approved.

Prompt 6 implementation status: the migration, private upload endpoint, metadata
validation, cover-photo constraint, and remove-association flow are implemented.
The prior Turbopack/PostCSS build failure did not reproduce in the user's local
VS Code PowerShell terminal; that production build is accepted as passing.

Prompt 10 adds `marketing_jobs`, a server-side output checklist, and queued job
records. Only the website listing output is currently available; social posts,
graphics, brochures, email, newsletter, and QR outputs are explicitly marked as
coming later until their approved templates/workflows exist. No fake assets or
download links are generated.

Prompt 7 adds `property_status_history` and `property_events` in
`migrations/20261223000400_create_property_history_and_events.sql`. Existing
property statuses receive a baseline history entry at the best known status
timestamp; original transitions before rollout cannot be reconstructed. A
database trigger records future inserts/status changes. Event start/end values
are stored as `timestamptz`; the dashboard interprets broker-entered local
date/time values in `America/Los_Angeles`. `migrations/20261223000500_standardize_property_event_timezone.sql`
records the timezone and private/public flag explicitly; dashboard-created
events are private. Exact same-property/type/start-time duplicates are rejected.
Both migrations are additive and do not modify or delete existing
property/photo records.

## Deferred production access blocker

The current property module deliberately uses the server-only `SUPABASE_SECRET_KEY`
through `lib/supabase-server.ts`, after the existing development dashboard session
has been checked. This keeps database transport centralized and keeps authentication
out of database callers, but the secret key maps to `service_role` and bypasses RLS.
It is development-only and must not be treated as production authorization.

Before deployment, replace the credential selection in that one transport module
with a verified authenticated-user access token, add the approved RLS policies and
authenticated grants, and test reads and mutations (including private notes) as both
authorized and unauthorized users. Individual property modules should continue to
call `propertyRequest`; they should not be rewritten for that transition. Do not
enable broad `anon` access or expose the secret key to browser code.

## Development configuration

Create or select a dedicated free-tier development project in Supabase. Use
its project API URL and keys from the project's connection/API key settings.
Set the following in the existing ignored `.env.local` as needed for future
server integration:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Development project API URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Current Supabase publishable key. This key does not grant property-table access. |
| `SUPABASE_SECRET_KEY` | Current server-only Supabase secret key for future authorized server operations. Never expose it in browser code or commit it. |
| `SUPABASE_DB_URL` | Development-only PostgreSQL connection URI, including database password, for administrative migrations. Keep it out of deployed application configuration. |

The migration itself needs administrative database access, such as via the
connected Supabase plugin or the Supabase CLI. For a connection URI, open the
development project's Connect dialog and choose Direct connection or Session
pooler (port 5432, which works on IPv4). Replace the password placeholder with
the database password, percent-encode any reserved characters, and store the
URI in the ignored `.env.local` file. Use SSL for the connection. The
publishable and secret API keys do not authorize schema migrations. No
additional application dependency is needed for Prompt 4.

For certificate-verified PostgreSQL connections use Supabase's published
[CA certificate](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt)
with hostname verification (`sslmode=verify-full`, or the client equivalent).

## Apply and verify

1. Confirm the development project identity and inspect its existing schema and
   migration history. The initial migration creates two tables, two trigger
   functions, one listing index, triggers, and access controls. It contains no
   changes to existing tables or rows and fails if a new object name collides
   with an existing one.
2. Apply `migrations/20261223000100_create_properties.sql` using the migration
   mechanism for that project (Supabase migration tool or CLI). Record the
   migration in the project's migration history. Each migration is applied once
   per database; the same file is repeatable on a clean development project.
3. Inspect both tables, their constraints, indexes, triggers, permissions and
   RLS settings.
4. Run `tests/property_schema.sql` in a single SQL session against the
   development project. It creates temporary synthetic rows in a transaction,
   checks validation and access, and rolls all fixture changes back. Expect the
   final result `Property schema checks passed`, with no SQL errors.

Do not run resets against hosted databases. Use new migrations for future schema
changes. No seed rows are required for this step.

References: [Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations),
[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
[pricing and free-tier limits](https://supabase.com/pricing).

Prompt 16 adds `crm_daily_runs` and `crm_reminders` for an idempotent 3:00 AM
America/Los_Angeles check. The current check supports birthdays, home-purchase
anniversaries, due follow-ups, holidays, and upcoming open-house events. Lease
reminders, past-client check-ins, and interaction-based reminders remain
deferred because their lease or Prompt 15 interaction data is not yet
implemented. The check creates reminders and editable email drafts only; it
never sends email automatically.

Prompt 18 adds deterministic email campaign templates and links eligible pending
CRM reminders to editable rows in `email_drafts`. The protected daily-check
endpoint creates drafts after the reminder check; it does not send them. Drafts
remain editable until approval, and the existing Resend test-mode, consent,
suppression, approval, and duplicate-send protections apply. Apply
`20261223001100_link_reminders_to_email_drafts.sql` before using the link, and
apply `20261223001200_seed_today_anniversary_fixture.sql` if the synthetic Jamie
Smith fixture is needed for today's anniversary test. These migrations are
additive and do not delete existing data.

Prompt 20 adds `google_reviews` synthetic review fixtures and
`google_review_requests` for neutral, consent-checked review-request drafts.
Live Google Business Profile synchronization and public response publishing
remain disabled. Apply `20261223001300_create_google_reviews.sql` after the
email-draft migration. The migration contains clearly labeled synthetic review
rows only.

Set `GOOGLE_REVIEW_URL` to Halcyon's official review form URL. Future live
Google Business Profile access requires an approved Google Cloud project,
OAuth client credentials, the Business Profile APIs enabled, an authorized
business account/location, and the provider's required review-management
permissions. Store OAuth client secrets and refresh tokens server-side only;
do not scrape Google or add a separate Places API.

The milestone extension adds `contact_milestones` with one row per completed
buyer closing, seller closing, tenant lease start, or owner lease-up. Buyer,
seller, and owner milestones become eligible seven days after their date;
tenant lease starts become eligible after fourteen days. Imported milestones
must set `review_request_eligible = false`, so historical imports never create
drafts automatically. Each milestone has its own idempotent review-request key,
allowing legitimate repeat transactions while the existing manually-created
request frequency key remains one request per contact per calendar year.
Apply `20261223001400_create_contact_milestones.sql` after the Prompt 20 review
migration. It includes clearly labeled synthetic Jamie and Taylor fixtures for
daily-check verification; no real historical records are added.
