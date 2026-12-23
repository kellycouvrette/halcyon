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

Photo metadata, property contacts, lookup provenance, status history, open house
events, and other module-specific tables are deferred to their respective prompts.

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
