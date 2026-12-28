# Halcyon Real Estate Dashboard

## Product Requirements and Technical Implementation Brief

**Document purpose:** A build specification for a coding agent
implementing a custom internal dashboard for Halcyon Real Estate
Services.

**Status:** Initial product brief. Items marked `[PLACEHOLDER]`,
`[CONFIRM]`, or `TODO` need real business details or a later
implementation decision.

## Current implementation addendum (2026-12-27)

This brief remains the product-scope source of truth. The following items
supersede the historical initial-authentication and email-provider wording
below and describe the deployed first version:

- The dashboard is deployed to the existing Vercel project at
  `https://halcyonca.com`. The public website remains separate from the
  protected dashboard routes.
- Authentication uses invite-only Supabase email/password Auth with an active
  `dashboard_users` membership allowlist. Public registration is disabled.
  Protected pages, mutations, private Storage, and exports require an active
  member and the signed eight-hour application session marker.
- Supabase-hosted PostgreSQL and Storage remain the single backend. Ordinary
  dashboard requests use the authenticated member JWT and RLS. The server-only
  `SUPABASE_SECRET_KEY` is reserved for the protected CRM job and trusted
  administration.
- Resend is the email provider. The verified sender is
  `ginger@halcyonca.com`; `EMAIL_REPLY_TO` is
  `gingercouvrette@yahoo.com`. Development uses `EMAIL_TEST_MODE=true` and a
  single `EMAIL_TEST_RECIPIENT`; production mode is supported but requires a
  final one-recipient acceptance check before activation.
- The CRM scheduler is GitHub Actions, invoked hourly and gated inside the app
  to 3:00 AM `America/Los_Angeles`. It creates reminders and editable drafts;
  it never sends automatically.
- Implemented current modules include property management and public listing
  synchronization, private photos, marketing/social/print exports, contacts
  and milestones, CRM reminders, Resend drafts, synthetic review management,
  and database-backed Blog and SEO posts with hero uploads. Prompt 9 AI property
  lookup, Prompt 15 interaction/task management, Prompt 19 newsletters, live
  Google Business Profile synchronization, and public review responses remain
  deferred.
- The deployed system still contains synthetic development fixtures. Real
  client records should not be entered until the remaining production
  acceptance checks are complete.

------------------------------------------------------------------------

# 1. Product vision

Build a private, web-based operating dashboard for Halcyon Real Estate
Services. The dashboard is the central place where the broker/property
manager maintains current property information, manages client
relationships, reviews AI-prepared communications, and creates branded
marketing materials.

The primary user is the broker, who is not highly technical. The
interface must be simple, visual, and action-oriented. She should not
need to understand AI prompts, APIs, automation rules, or database
concepts.

The system should be designed around this principle:

> Enter information once, then reuse it consistently across the website,
> CRM, marketing graphics, brochures, newsletters, and reminders.

This is not intended to replace QuickBooks, the accountant's systems, an
MLS, or a full transaction-management platform. Financial accounting,
payment tracking, escrow/transaction management, and bookkeeping are
explicitly out of scope.

## Primary outcomes

1.  A single source of truth for Halcyon's live property listings and
    rental availability.
2.  Automated updates to the existing Halcyon website when property
    information changes.
3.  A simple CRM with scheduled, personalized communication drafts and a
    daily approval queue.
4.  A marketing studio that creates consistent, branded social media
    content from reusable templates.
5.  A reusable tri-fold brochure generator and other property-print
    collateral.
6.  Neighborhood newsletters and local content that help Halcyon
    maintain a useful online presence.
7.  Google Business Profile/review monitoring and ethical local SEO
    workflows.
8.  A dashboard that can be maintained and expanded without requiring
    the broker to operate technical tools.

------------------------------------------------------------------------

# 2. Key product decisions and constraints

These decisions are part of the requested scope and should guide
implementation.

-   **Web dashboard:** Build a responsive web application in this
    repository. The broker reaches it through its private dashboard URL;
    do not link it from the public `halcyonca.com` navigation, header, or
    footer. Match the existing website's branding without exposing the
    dashboard to ordinary visitors.
-   **Repository and branch:** Build the dashboard in this repository,
    on the user's current dashboard branch. Keep it separate from public
    pages in routing and layout. Do not add a dashboard/login link to
    public navigation, the public header, or the public footer. The
    dashboard URL must still require real authentication; an obscure URL
    is not an access-control measure. Do not switch branches without the
    user's direction.
-   **Authentication:** Use invite-only Supabase email/password Auth with an
    active `dashboard_users` membership allowlist. Public registration is
    disabled. Protected pages and operations require server-side membership
    validation, a signed HTTP-only application session marker with an
    eight-hour limit, and Supabase RLS for ordinary database/storage access.
    Do not add a public dashboard link or expose privileged credentials to
    client code. This initial release has no broader role-management UI or MFA.
-   **Visual design:** Match the existing Halcyon website's visual
    language: colors, typography, logo, spacing, tone, and general
    aesthetic. Inspect the live website before implementing the design.
    Do not invent a new brand identity.
-   **CSS only:** Use plain CSS (or CSS Modules). Do not use Tailwind
    CSS. A component library is optional only if it can be styled to
    match the website and does not introduce Tailwind as a dependency.
-   **Existing public-site styling:** This no-Tailwind rule applies to
    the new dashboard only. Preserve the existing public website and its
    Tailwind styling; do not migrate or reformat public pages as part of
    dashboard work.
-   **Package manager:** Keep the repository's current package-manager
    setup with the smallest possible change. Do not migrate between npm
    and pnpm or delete/regenerate lockfiles just to standardize; inspect
    the existing environment and use its current convention.
-   **Property database:** The dashboard's property database is the
    authoritative source for which properties Halcyon considers active,
    for sale, for rent, coming soon, pending, leased, sold, or otherwise
    inactive.
-   **No MLS lookup:** Do not build MLS search, MLS synchronization, or
    MLS-based listing ingestion.
-   **AI-powered property lookup:** When the broker enters an address or
    partial property identifier, use the OpenAI Responses API with its
    built-in `web_search` tool to search publicly accessible web results,
    prioritizing Zillow and then other relevant property-information
    sources. Ask the model to return candidate facts in a structured
    format with source URLs and retrieval details. Show the result in an
    editable confirmation dialog. The broker must confirm that it is the
    correct property and review the suggested fields before saving.
-   **Lookup limitations and fallback:** Web search may not be able to
    access every Zillow page, listing photo, or data field, and results
    may be incomplete, stale, or ambiguous. Do not assume web search is
    equivalent to a direct Zillow API or unrestricted database access.
    Do not build an unauthorized or terms-violating scraper. If search
    fails or returns insufficient/ambiguous results, let the broker
    manually enter specifications, description, price, and status and
    upload the cover photo and additional photos. Property creation must
    never depend on successful AI lookup. Treat all retrieved
    information as unverified suggestions; never silently overwrite
    broker-confirmed information.
-   **Property-driven production:** After saving a property, show a
    checklist of the outputs the broker wants produced. Only generate
    selected outputs.
-   **Email workflow:** Check scheduled CRM events every morning.
    Prepare drafts and put them in an approval queue. The broker can
    edit, approve/send, or reject. Do not send generated CRM emails
    without explicit approval.
-   **Reusable templates:** Social graphics, stories, flyers, and
    tri-fold brochures must use centrally managed HTML/CSS templates. AI
    supplies copy or optional supplemental decorative imagery; it should
    not create the final property advertisement as an uncontrolled flat
    image.
-   **Accounting:** Do not implement payment tracking, rent collection,
    bookkeeping, income/expense ledgers, or accounting reports.
    QuickBooks and the accountants remain responsible for those.
-   **Transactions:** Do not implement escrow or transaction management,
    closing checklists, contingency deadlines, or transaction
    accounting. Those workflows are out of scope.
-   **No forced AI:** Use deterministic application code for dates,
    status changes, scheduling, templates, and data validation. Use AI
    where it adds value: writing, summarization, classification, and
    optional supplemental creative assets.
-   **Approval-first:** Public marketing, email sending, and review
    responses require human review/approval. Never auto-publish or
    auto-send by default.

------------------------------------------------------------------------

# 3. Proposed technology and deployment

The product should be a conventional web application with a backend API,
database, object storage, and scheduled background jobs.

## 3.1 Approved initial stack

The following initial stack decisions were approved by the user on
2026-12-22. Prefer free tiers and existing project technology; do not
replace these choices without asking.

| Layer | Approved initial choice | Notes |
| --- | --- | --- |
| Frontend and backend | Existing Next.js App Router, React, and TypeScript | Use Next.js route handlers and server-side code for application APIs; do not add a separate backend framework for the initial version. |
| Styling | Plain CSS or CSS Modules for dashboard UI | No Tailwind in dashboard files. Existing public website styling remains unchanged. |
| Database | Supabase-hosted PostgreSQL free tier | Use version-controlled SQL migrations. |
| Authentication | Invite-only Supabase email/password Auth with `dashboard_users` membership checks | Public registration is disabled. Protected operations require an active member, an eight-hour application session marker, and RLS. Owner/admin invitations are generated by the local administrator script; there is no public registration or user-management screen. |
| File storage | Supabase Storage free tier | Private-by-default property media and generated assets; expose only explicitly approved public outputs. |
| AI | OpenAI API | API usage is an expected paid exception. Keep `OPENAI_API_KEY` server-side and configurable through environment variables. |
| Email | Resend REST API using a server-side API key | Verified sender is `ginger@halcyonca.com`; replies use `gingercouvrette@yahoo.com`. Development keeps `EMAIL_TEST_MODE=true` and a single test recipient. Production mode is supported only after explicit acceptance. Every send requires human approval and eligibility checks. |
| Scheduled CRM check | GitHub Actions scheduled workflow, using the repository's available free allowance | Target 3:00 AM `America/Los_Angeles`; use a timezone-aware application check and idempotency. GitHub schedules are best-effort and may be delayed; they do not provide a precise-time/SLA guarantee. Revisit only if stronger reliability is required. |
| Social/document rendering | Deterministic HTML/CSS; use Playwright for PDF/image rendering if needed | Confirm runtime compatibility before adding dependencies. Never create final text-heavy property graphics as uncontrolled flat AI images. |
| Hosting and domain | Existing Next.js application deployed on Vercel; domain managed at GoDaddy | Preserve the current Vercel deployment. GoDaddy remains the registrar/DNS manager; domain routing to Vercel is separate from application/database hosting. Do not change production DNS or deployment settings without explicit approval. |

Free-tier limits, terms, and availability can change. Check current
official provider limits before implementation. Do not promise that
production hosting, storage, backups, or scheduled execution will remain
free indefinitely.

### Vercel and Supabase deployment notes

- Vercel hosting and a GoDaddy-managed domain do not require changing the
    approved Supabase PostgreSQL database decision. Supabase is an external
    managed service; configure its URL and keys in Vercel project
    environment variables for the appropriate deployment environments.
- The Next.js app may run in serverless/short-lived execution contexts.
    Do not depend on a persistent database socket, writable local disk,
    in-process scheduler, or long-running worker. Prefer Supabase's
    supported server-side client/API and row-level security for application
    access. If a direct PostgreSQL driver is later justified, use the
    provider's supported pooled connection option and verify compatibility
    with Vercel execution limits before adoption.
- Keep `SUPABASE_SECRET_KEY` and all other privileged credentials
    server-only. Public/publishable keys are not authorization; database
    access must still be protected by row-level security and server-side
    authorization.
- Keep GitHub Actions as the approved initial CRM scheduler. It can call
    a protected Vercel endpoint with a server-only `CRON_SECRET`; the
    endpoint must authenticate the job and be idempotent. A static UTC
    cron does not itself follow Pacific daylight-saving changes, so invoke
    often enough and gate execution using `America/Los_Angeles` inside the
    job. Scheduling remains best-effort.

## 3.2 Could the OpenAI API be the only paid service?

**Possibly, especially for a small first version, but this should not be
assumed.**

The domain is already owned. PostgreSQL can be run for free locally or
on a free-tier service. Some hosting, storage, authentication, and email
options have free tiers. However, production use may create costs or
limits in:

-   Application hosting and backend compute.
-   Database hosting, backups, and storage.
-   Image/file storage and bandwidth.
-   Email delivery and provider API access.
-   Scheduled/background job hosting.
-   Zillow or other property-data access, if an authorized paid provider
    is required.
-   Google Business Profile API access is generally not a per-call
    subscription, but requires eligibility, project setup, OAuth, and
    API compliance.

Minimize recurring expenses by using the approved free tiers, existing
    hosting where suitable, the approved Resend REST API, and deterministic HTML/CSS
rendering. Use OpenAI only for tasks that benefit from it. Avoid Redis
and additional paid infrastructure until a demonstrated need justifies
reconsidering the stack. Report free-tier limitations or likely paid
upgrades before they affect implementation or reliability.

## 3.3 Environment and secrets

Use environment variables for all secrets. Never expose API keys in
frontend code. Add a tracked `.env.example` with variable names and
empty/fake placeholders only. Put actual local secrets in the
Next.js-ignored `.env.local`; never put real credentials in a tracked
`.env` file. Confirm the ignore rule before creating any local secret
file. The OpenAI variable is `OPENAI_API_KEY`; the user will supply its
value later.

Example `.env.example`:

``` dotenv
APP_ENV=development
APP_BASE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
# Development migrations only; keep out of deployed application settings.
SUPABASE_DB_URL=

# Supabase Auth and server-side administration.
OPENAI_API_KEY=
OPENAI_MODEL=
RESEND_API_KEY=
EMAIL_FROM=ginger@halcyonca.com
EMAIL_REPLY_TO=gingercouvrette@yahoo.com
EMAIL_TEST_RECIPIENT=
EMAIL_TEST_MODE=true
EMAIL_MAILING_ADDRESS=14282 Danielson Street, Poway, CA 92064
GOOGLE_REVIEW_URL=https://search.google.com/local/writereview?placeid=ChIJ15khh5f724AR2D0HFP65-zo
CRON_SECRET=
```

Do not commit real `.env` files, API keys, OAuth tokens, service-role
keys, session secrets, cron secrets, or client data. `SUPABASE_SECRET_KEY`,
`SUPABASE_DB_URL`, Resend API secrets/tokens, `OPENAI_API_KEY`, and
`CRON_SECRET` are server-only. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is
publishable but is not an authorization mechanism; RLS and server-side
membership checks remain required.

------------------------------------------------------------------------

# 4. User experience and navigation

## 4.1 Main navigation

Use a simple left navigation/sidebar on desktop and a suitable compact
navigation on mobile.

Primary sections:

1.  **Home / Today**
2.  **Properties**
3.  **CRM / Contacts**
4.  **Marketing Studio**
5.  **Documents**
6.  **Neighborhood & SEO**
7.  **Reviews**
8.  **Tasks / Approvals**
9.  **Settings**

The dashboard home screen should emphasize what needs the broker's
attention today, not analytics for their own sake.

## 4.2 Home dashboard

Display: - Active properties for sale. - Active rental listings. -
Upcoming open houses. - New or recently changed properties. - CRM drafts
awaiting approval. - Upcoming birthdays and home-purchase
anniversaries. - Follow-ups due. - Lease renewal reminders (date
reminders only; no payment tracking). - New Google reviews awaiting
response. - Marketing assets ready to download. - Failed or incomplete
automations that need attention.

Use plain language, large buttons, clear status labels, and property
photos.

## 4.3 Approval inbox

Provide one consolidated queue for: - Email drafts. - Social media
assets/captions. - Property brochure PDFs. - Newsletter drafts. -
Suggested Google review responses. - Any proposed public-facing content.

Each queue item should show: - What it is. - Why it was created. -
Related contact/property/campaign. - Creation date and intended
send/publish date. - Preview. - Edit action. - Approve action. - Reject
action. - Regenerate action where applicable.

Approval actions must be logged. Rejecting an item should not silently
delete the underlying contact, property, or campaign.

------------------------------------------------------------------------

# 5. Property management: canonical source of truth

## 5.1 Purpose

The property module is the core of the system. It defines which
properties are currently live and supplies the verified data used by the
website, CRM, marketing templates, brochures, and newsletters.

A property should be entered once and reused everywhere.

## 5.2 Property fields

Suggested initial fields:

### Identity

-   Internal property ID.
-   Street address.
-   Unit number.
-   City.
-   State.
-   ZIP code.
-   Display address.
-   Property nickname/internal label (optional).
-   Property type.
-   Property lookup provider reference (optional).
-   External source URL (optional).

### Listing information

-   Listing category: `sale`, `rental`, or other configured category.
-   Status: `draft`, `coming_soon`, `active`, `pending`, `leased`,
    `sold`, `withdrawn`, `inactive`.
-   Asking price or monthly rent.
-   Bedrooms.
-   Bathrooms.
-   Square footage.
-   Lot size (optional).
-   Year built (optional).
-   Parking information.
-   HOA/community information (optional).
-   Property features.
-   Amenities.
-   Public-facing description.
-   Internal notes (never exposed publicly by default).
-   Listing start date.
-   Status-change date.
-   Open house date/time(s), if applicable.
-   Website visibility.
-   Marketing eligibility/approval status.

### Contacts and attribution

-   Listing agent/broker.
-   Property owner/landlord.
-   Related tenant(s), if applicable.
-   Related buyer/seller contacts where appropriate.
-   Contact permissions and communication preferences must be stored
    separately from property data.

### Media

-   Main/hero image.
-   Additional property photographs.
-   Photo ordering.
-   Alt text.
-   Photo source/ownership/usage notes.
-   Optional floor plan or other approved attachments.

## 5.3 Add-property workflow

1.  Broker selects **Add Property**.
2.  Broker enters an address, partial address, or other identifying
    information.
3.  Backend calls the configured property lookup provider if available.
4.  Display a confirmation dialog containing the returned candidate:
    -   Address.
    -   Property type.
    -   Bedrooms/bathrooms.
    -   Square footage.
    -   Other available public facts.
    -   Source and source URL.
5.  Broker confirms whether this is the correct property.
6.  If correct, prefill suggested fields.
7.  If incorrect, allow another lookup or manual entry.
8.  Broker edits and confirms all important information.
9.  Broker uploads/selects actual property photos.
10. Broker chooses listing category and status.
11. Save as draft or active.
12. Show a production checklist for the outputs to create.

**Important:** Retrieved property information is unverified suggested
data. The broker must confirm it. Do not treat Zillow estimates or
third-party data as the authoritative listing price, property condition,
or broker-supplied listing facts.

### AI lookup integration behavior

Use the OpenAI Responses API with the built-in `web_search` tool for the
initial property lookup workflow. Keep the lookup implementation behind
a backend service/interface so the provider can be changed later without
rewriting the property module.

Suggested service contract:

```python
class PropertyLookupService:
    async def search_property(self, address: str) -> list[PropertyCandidate]:
        ...
```

Each `PropertyCandidate` should contain, where available:

- Normalized address and possible unit number.
- Property type.
- Bedrooms and bathrooms.
- Square footage, lot size, and year built.
- Publicly stated features or description.
- Public listing/property page URL(s), with source labels.
- Image preview URL(s), only when an accessible and permitted image URL
  is returned.
- Retrieval timestamp.
- Field-level source/provenance where practical.
- Confidence or ambiguity notes where the model can provide them.

Search priority should be Zillow first, followed by other relevant
publicly accessible property-information sources. The model must not
invent missing fields. Missing values should be returned as null/unknown,
not guessed.

**Important implementation rules:**

1. Call the OpenAI API from the backend only. Never expose the API key in
   frontend code.
2. Use web search results and source URLs as research suggestions, not
   as authoritative property records.
3. Do not assume Zillow pages, listing photos, or all property details
   will be accessible through web search.
4. Do not bypass access controls, use hidden/private endpoints, or build
   scraping that violates a site's terms.
5. Display source links and the retrieval date in the confirmation UI.
6. Require the broker to confirm the property match and review/edit
   suggested facts before saving.
7. Keep manually entered and broker-confirmed values authoritative.
   A later lookup must not overwrite them without explicit confirmation.
8. If the lookup fails, returns no candidate, or is ambiguous, offer a
   manual-entry path immediately. The broker can enter all specifications
   and upload the cover photo and additional photos herself.
9. Store the lookup result and source metadata only as needed for audit
   and troubleshooting; do not treat it as a permanent live data feed.

The manual workflow must support the same property fields and downstream
production checklist as the AI-assisted workflow. No separate Zillow API
or dedicated property-data subscription should be required for the
initial version. If a direct authorized data provider is considered in
the future, evaluate its cost, licensing, coverage, and reliability
before adding it.

## 5.4 Post-save production checklist

After a property is created or materially updated, show checkboxes for
desired outputs.

Example options: - \[ \] Publish/update property on Halcyon website. -
\[ \] Create Instagram feed post. - \[ \] Create Instagram story. - \[
\] Create Facebook post. - \[ \] Create open house graphic. - \[ \]
Create property brochure / tri-fold. - \[ \] Create single-page flyer. -
\[ \] Draft email announcement to selected CRM segments. - \[ \] Add to
next neighborhood newsletter. - \[ \] Create QR code linking to the
property page.

Only selected outputs should be generated. Some outputs should be
disabled or hidden unless relevant; for example, an open house graphic
needs an open house date and time.

The broker should be able to save the property without generating
anything.

## 5.5 Property status behavior

Status changes should trigger predictable actions, with approval where
public content is affected.

Examples: - `draft` → `active`: offer website publishing and listing
marketing generation. - `active` → `pending`: update website status and
offer an optional pending announcement. - `active` → `sold`: offer a
sold announcement and update website. - `active` rental → `leased`:
remove from available rentals and optionally create a leased
announcement. - `active` → `withdrawn`: remove or archive from public
listings according to configuration.

Do not delete historical property records when a listing is no longer
active. Preserve history and assets.

## 5.6 Website integration

The dashboard's property database is authoritative. The existing website
should consume property data from the dashboard backend or a generated
public listing feed.

Preferred approach: - Add a secure backend endpoint for public, approved
property data. - The existing website reads this endpoint and renders
the property cards/detail pages. - Alternatively, if the current website
platform supports it, update its CMS through a supported API. - Keep
internal notes, private contacts, private documents, and unapproved
content out of public responses.

Required public data: - Approved display address. - Listing category and
status. - Approved price. - Bedrooms/bathrooms/square footage. -
Approved description and features. - Approved photos. - Property detail
URL or slug. - Open house details where applicable.

Include caching and a clear publish/unpublish mechanism. Do not expose
the full database to the public website.

Initial dashboard-to-website behavior approved on 2026-12-23: saving a
property with status `active` is the broker's approval to publish it on
the matching For Sale or For Rent page. The server sets
`website_visible = true` for active records and clears it for other
statuses; public listing queries require active status and exclude
archived records. Draft, coming-soon, pending, leased, sold, withdrawn,
and inactive records remain off these public listing pages. Existing
static listings remain in place and are de-duplicated against dashboard
records by address until they are intentionally retired.

------------------------------------------------------------------------

# 6. CRM and relationship management

## 6.1 Contact categories

Support configurable contact types: - Past buyer. - Past seller. -
Prospective buyer. - Prospective seller. - Property owner / landlord. -
Tenant. - Vendor. - Referral partner. - Other.

A contact may have more than one relationship/type.

## 6.2 Contact record fields

-   Contact ID.
-   First and last name.
-   Preferred name.
-   Email address(es).
-   Phone number(s).
-   Mailing address.
-   Birthday (optional).
-   Household/partner relationship (optional).
-   Contact type(s).
-   Related properties.
-   Date of purchase/sale/lease where relevant.
-   Home purchase anniversary date.
-   Lead source/referrer.
-   Communication preferences.
-   Email marketing consent/source/date where applicable.
-   Unsubscribe/suppression status.
-   Notes.
-   Tags.
-   Last interaction date.
-   Next follow-up date.
-   Created/updated timestamps.

Use placeholder records for development and testing only. Example
names: - `[PLACEHOLDER CONTACT: Jamie Smith]` -
`[PLACEHOLDER CONTACT: Taylor and Morgan Lee]` -
`[PLACEHOLDER CONTACT: Alex Rivera]`

Do not populate production with invented client data.

## 6.3 Interaction timeline

Each contact should have a chronological timeline of recorded
interactions: - Email sent/received where integration permits. - Email
campaign. - Phone call (manual log). - Meeting (manual log or calendar
integration later). - Open house attendance. - Referral. - Note added. -
Property purchase/sale/lease milestone. - Follow-up completed.

Do not assume the system has access to the broker's mailbox unless an
email integration is connected and authorized.

## 6.4 Morning CRM review

Run the scheduled check at 3:00 AM in `America/Los_Angeles` local time
(the user's requested 3 AM Pacific time; observe daylight-saving time).
The initial scheduler is a free GitHub Actions scheduled workflow, with
an application-level timezone check and idempotency to prevent duplicate
work. GitHub may delay scheduled runs, so show failures or missed runs
in the dashboard and do not claim exact-time guarantees. Revisit a paid
or always-on scheduler only if stronger timing/reliability guarantees
are later required.

The job should identify: - Birthdays coming up within the configured
lead time. - Holidays or seasonal campaigns configured by the broker. -
Home purchase anniversaries. - Past-client check-ins due. - Follow-ups
due or overdue. - Lease renewal reminders. - Upcoming open house
follow-ups. - Contacts who have not been contacted in a configurable
period, if their communication preferences permit. - Other approved
recurring CRM workflows.

The job should create draft actions, not send messages.

### Draft lifecycle

`generated` → `pending_review` → `approved` → `sent`

Alternative terminal states: - `rejected` - `cancelled` - `failed`

The broker can: - Preview. - Edit subject/body. - Change recipient where
permitted. - Approve and send. - Reject. - Snooze/reschedule. -
Regenerate.

Store the source event and the prompt/context used to create the draft,
while avoiding unnecessary retention of sensitive prompt data.

Prevent duplicate drafts and duplicate sending using idempotency keys,
such as `(contact_id, campaign_type, event_date)`.

## 6.5 CRM campaign types

Implement campaign types as configurable templates/workflows:

1.  Birthday greetings.
2.  Holiday greetings.
3.  Home purchase anniversary.
4.  Annual past-client check-in.
5.  Seasonal home maintenance reminders.
6.  Neighborhood market updates.
7.  New listing alerts for opted-in, relevant buyer contacts.
8.  Open house follow-up.
9.  Seller check-ins.
10. Lease renewal reminders.
11. Referral requests.
12. Google review requests after appropriate client milestones.
13. Thank-you messages for referrals.
14. New homeowner tips.
15. Local community/newsletter updates.

Campaigns should support: - Audience/segment selection. - Draft
generation. - Send date/time. - Approval requirements. -
Exclusion/suppression rules. - Unsubscribe handling. - Delivery
status. - Audit history.

Do not send promotional messages to contacts who have opted out or lack
the required permission. Implement applicable CAN-SPAM requirements,
including truthful sender information, a valid business postal address,
and a functional unsubscribe process for commercial email. Confirm
applicable requirements for each campaign type.

## 6.6 Email integration

Use the official Resend REST API with a server-side API key. The verified
sender is `ginger@halcyonca.com` and replies go to
`gingercouvrette@yahoo.com`. Development uses `EMAIL_TEST_MODE=true` and
restricts delivery to `EMAIL_TEST_RECIPIENT`; production mode is supported only
after explicit acceptance. Do not send to real client recipients during testing.

The `halcyonca.com` sending domain is verified in Resend. Store delivery status
and failures and provide unsubscribe and suppression handling. Keep production
mode disabled until the final one-recipient acceptance check passes.

Keep the Resend API key server-side and use the provider-supported REST
credential mechanism.

Deterministic campaign templates are the baseline implementation for CRM email
drafts and must remain available without an OpenAI API key. The daily CRM check
may create editable drafts for supported birthday, holiday, home-purchase
anniversary, follow-up, and open-house reminders. Each draft remains subject to
recipient eligibility, consent, suppression, explicit broker approval, and
duplicate-prevention checks before Resend delivery.

------------------------------------------------------------------------

# 7. Marketing Studio

## 7.1 Purpose

Create consistent, professional Halcyon marketing content from property
records and reusable branded templates.

The uploaded reference examples establish two important design
directions: 1. **Available Rentals:** A multi-property layout with clear
addresses, rent, bedrooms/bathrooms, square footage, brief descriptions,
and property photos. 2. **Open House / Individual Listing:** A large
exterior property photo, prominent address and price, open house
date/time, and broker contact information.

Use these as design references, not as assets to copy. The actual
Halcyon template should match the existing website branding.

## 7.2 Template-driven rendering

Do not ask an image model to produce final text-heavy listing graphics.
Use deterministic HTML/CSS templates rendered to PNG/JPEG/PDF.

Create centrally managed templates with: - Logo. - Brand colors. -
Typography. - Broker name/contact information. - License
information/disclosures where required. - Image slots. - Data-bound text
fields. - Responsive or format-specific layouts.

Templates should have version numbers and preview images. Updating a
template should affect future generated assets, not silently overwrite
previously approved/published assets.

## 7.3 Initial template placeholders

Create placeholder templates for:

-   `[TEMPLATE: Just Listed - Feed 4:5]`
-   `[TEMPLATE: Just Listed - Story 9:16]`
-   `[TEMPLATE: Open House - Feed 4:5]`
-   `[TEMPLATE: Open House - Story 9:16]`
-   `[TEMPLATE: Just Sold - Feed 4:5]`
-   `[TEMPLATE: Available Rentals - Multi-property Feed]`
-   `[TEMPLATE: Rental Listing - Individual Feed]`
-   `[TEMPLATE: Holiday / Seasonal Greeting]`
-   `[TEMPLATE: Neighborhood Newsletter Header]`
-   `[TEMPLATE: General Halcyon Branded Announcement]`

All templates should initially contain placeholder copy, placeholder
property photos, and placeholder broker details until real brand assets
and information are supplied.

## 7.4 AI-generated copy

OpenAI can draft: - Instagram captions. - Facebook captions. - Short
property descriptions. - Longer marketing descriptions. - Headlines. -
Calls to action. - Hashtag suggestions. - Newsletter introductions. -
Neighborhood update summaries.

The AI must use verified fields from the property/contact database. It
must not invent: - Property features. - Renovations. - Views. - School
quality. - Neighborhood amenities. - Price or availability. - Open house
dates/times. - Broker credentials. - Claims about a property's
condition.

Generated copy should be editable and require approval.

## 7.5 Image generation

Use image generation only for appropriate supplemental creative
material, such as: - Holiday/seasonal decorative graphics. - Generic
neighborhood lifestyle illustrations. - Non-property-specific campaign
backgrounds. - Decorative visual elements.

Do not generate or alter property photos in ways that could misrepresent
the actual home, its condition, layout, finishes, fixtures, views, or
surroundings. Do not use synthetic imagery as though it were an actual
photograph of a listed property.

Actual listing photos should be used for property marketing. Allow crop,
positioning, brightness/contrast adjustments that do not materially
misrepresent the property.

## 7.6 Marketing workflow

1.  Property is saved or updated.
2.  Broker selects desired marketing outputs.
3.  Backend queues generation jobs.
4.  System creates graphics and copy using the selected template
    versions.
5.  Assets appear in Marketing Studio / Approval Inbox.
6.  Broker previews each output.
7.  Broker edits copy or selects a different photo/template.
8.  Broker approves or rejects.
9.  Approved files become downloadable.
10. Optional future integration may publish to connected social
    accounts, but the initial version should focus on download/export.

Support bulk download of a complete marketing package.

## 7.7 Social publishing integration

Initial version: - Generate assets. - Provide download buttons. -
Provide copyable captions. - Provide suggested posting format and
dimensions. - Track manually marked as posted, if useful.

Future version: - Investigate official Meta/Instagram Graph API
capabilities and account eligibility. - Allow scheduled publishing only
where supported by the relevant API and account type. - Require explicit
approval before publishing. - Do not automate browser login or use
unofficial scraping/automation to publish posts.

------------------------------------------------------------------------

# 8. Brochure and print document generator

## 8.1 Purpose

Generate a Halcyon-branded, print-ready tri-fold brochure from the
property database.

The broker should click **Generate Brochure**, preview it, and download
a PDF.

## 8.2 Tri-fold template

Create a placeholder US Letter tri-fold template on an 11-by-8.5-inch
landscape sheet divided into six panels. Use the existing website's
colors, typography, and available brand assets as a visual starting
point, with placeholder copy/photos/details wherever business content
is not confirmed. Use US Letter 8.5-by-11-inch portrait for the
single-page flyer. These are draft templates, not print-final: confirm
the printer's fold, panel widths, margins, and bleed requirements before
representing a PDF as print-ready.

Suggested content:

  -----------------------------------------------------------------------
  Panel                               Content
  ----------------------------------- -----------------------------------
  Front cover                         Hero photo, address, price, logo,
                                      short headline

  Inside left                         Property introduction and key
                                      highlights

  Inside center                       Interior/exterior photo gallery

  Inside right                        Features, specifications, amenities

  Back inside/left                    Neighborhood/location information

  Back cover                          Broker contact details,
                                      brokerage/license details, QR code
  -----------------------------------------------------------------------

The precise panel arrangement should be verified against the printer's
required fold and bleed specifications. Support print-safe margins,
bleed where needed, and correct panel ordering.

## 8.3 Other document templates

Also support: - Single-page property flyer. - Open house handout. -
Rental property flyer. - Available rentals multi-property sheet. -
Property feature sheet. - Just Sold flyer.

## 8.4 Technical implementation

Use HTML/CSS templates and Playwright or another reliable HTML-to-PDF
renderer.

Requirements: - Consistent page dimensions. - Print CSS. -
High-resolution image handling. - Correct page/panel ordering. -
Embedded or reliably available fonts. - QR code to the public property
page, if enabled. - PDF preview in dashboard. - Downloadable PDF. -
Template version tracking.

The AI may draft the property introduction from verified property facts,
but the final layout must be deterministic.

------------------------------------------------------------------------

# 9. Neighborhood newsletters and local content

## 9.1 Purpose

Create useful, recurring neighborhood newsletters that strengthen
Halcyon's relationship with past clients and local residents and provide
useful, locally relevant content.

The newsletter should not be an excuse to send generic AI-generated
filler. It should contain useful information that can be verified.

## 9.2 Potential newsletter content

-   Local community events.
-   City/community announcements.
-   Local business spotlights.
-   Seasonal home maintenance tips.
-   Relevant neighborhood real estate market updates.
-   New Halcyon listings, where appropriate.
-   Recently sold Halcyon properties, where appropriate.
-   Local parks, recreation, and community resources.
-   Short introductions to local organizations.
-   Community stories and seasonal guides.

Initial workflow clarification (approved 2026-12-22): “local content”
does not mean automatically gathering local events, neighborhood facts,
or geographically targeted newsletter material. Initial user-initiated
content work is property-driven: after adding/updating a property, the
broker selects social-media and/or flyer/tri-fold outputs. Separately,
the 3 AM CRM check prepares email drafts for the broker to review and
explicitly send. Automated local-news/newsletter sourcing and
geography-dependent content are deferred; confirm service areas and
approved sources before implementing that later scope.

## 9.3 Newsletter workflow

1.  Scheduled job creates a new newsletter draft for the configured
    period.
2.  System gathers candidate content from approved sources or manually
    entered items.
3.  AI summarizes and drafts content with source references.
4.  Broker reviews every item.
5.  Broker edits, removes, or approves content.
6.  System renders the newsletter using a reusable HTML/email template.
7.  Broker approves the recipient segment and sends it.
8.  Store the final newsletter and delivery record.

Every factual external item should retain its source URL and retrieval
date for review. Do not publish unverified claims or scrape websites in
violation of their terms.

## 9.4 Newsletter audience and consent

Allow the broker to select a permitted audience segment. Apply
unsubscribe/suppression rules. Provide an archive of past newsletters,
ideally with public web versions that can be linked from the Halcyon
website.

------------------------------------------------------------------------

# 10. Google visibility, local SEO, and reviews

## 10.1 Objective

Improve Halcyon's legitimate visibility in Google Search and Google Maps
by maintaining accurate business information, useful property pages,
useful local content, and a strong customer-review process.

Do not promise or attempt to manipulate Google's ranking algorithm. The
goal is to improve the quality, relevance, accuracy, and discoverability
of Halcyon's online presence in ways consistent with Google's
guidelines.

## 10.2 Google Business Profile monitoring

Investigate integration with the official Google Business Profile APIs,
subject to account eligibility, OAuth, permissions, and API
availability.

Potential features: - Display latest reviews in dashboard. - Notify
broker when a new review appears. - Show review rating and date. - Draft
a suggested response using AI. - Allow broker to edit and approve
response. - Publish response through an authorized official API if
supported. - Link to the Google Business Profile review page. - Track
whether a review has been answered. - Provide a simple review-request
workflow after appropriate client milestones.

If official API integration is not available, provide a reliable
manual/notification-based fallback. Do not scrape Google Maps or Google
Business Profile pages.

Current implementation uses a manual disconnected workspace with synthetic
review fixtures. Live synchronization and public response publishing require
an approved Google Cloud project, OAuth credentials, an authorized Business
Profile account/location, and the official review-management permissions.

Review-request automation uses explicit contact milestones: buyer closing,
seller closing, and owner lease-up trigger seven days after the milestone;
tenant lease start triggers fourteen days after. Each completed milestone can
produce at most one request. Imported historical milestones are marked
ineligible and do not trigger drafts automatically.

## 10.3 Review generation

Build a compliant review-request workflow: - Trigger after an
appropriate completed client interaction. - Draft a neutral, polite
request. - Send only to eligible contacts. - Link to the official review
form. - Do not offer incentives for reviews. - Do not ask only happy
clients to leave reviews while suppressing unhappy clients. - Do not
create fake reviews or generate reviews on behalf of clients. - Do not
condition service or benefits on a positive review.

Example request template:

`[PLACEHOLDER: Review request email]`

Subject: Thank you for working with Halcyon

Body: `[PERSONALIZED THANK-YOU]`

If you have a moment, we'd appreciate an honest review of your
experience working with Halcyon. Your feedback helps other people learn
about our services.

`[GOOGLE REVIEW LINK]`

## 10.4 Website SEO improvements

The dashboard should support SEO-friendly property and business content.

For property pages: - Unique, descriptive page titles. - Unique meta
descriptions. - Human-readable URLs/slugs. - Descriptive image alt
text. - Fast-loading, appropriately sized images. - Canonical URLs. -
XML sitemap updates. - Correct indexing/no-index status based on
property status and business policy. - Structured data only where
appropriate and accurate. - Internal links between relevant property,
service, and neighborhood pages.

For the business website: - Consistent business name, address, phone,
and business details. - Clear service pages. - Clear geographic
service-area information. - Broker/team information and credentials. -
Useful FAQs. - Contact page with accurate information. - Privacy policy
and other required website disclosures. - Mobile-friendly performance
and accessibility. - HTTPS and sensible redirects.

Do not generate dozens of near-duplicate, thin neighborhood pages.
Create fewer, genuinely useful pages with original local information.

## 10.5 Local content opportunities

Create a content calendar for useful local pages and articles, for
example: - Living in Poway. - Rancho Bernardo neighborhood guide. -
Local parks and recreation. - Community events calendar. - Seasonal home
maintenance in San Diego County. - Understanding the local rental
market. - Homebuyer/seller educational guides. - Local business and
community spotlights.

Every article should be reviewed for accuracy and usefulness. AI may
help draft and structure content, but should not fabricate local facts,
statistics, quotes, or personal experiences.

## 10.6 SEO monitoring dashboard

Potential metrics: - Google Search Console clicks, impressions, average
position, and indexed pages. - Website traffic and referral sources, if
analytics is configured. - Search queries and pages receiving
impressions. - Google Business Profile performance metrics where
available through authorized APIs. - Review count, average rating, and
response status. - Broken links and missing metadata. - Property pages
missing photos, descriptions, or alt text.

Use Google Search Console and other official/authorized integrations
where possible. Metrics are diagnostic; do not treat a change in average
position as proof that a particular dashboard action caused a ranking
change.

------------------------------------------------------------------------

# 11. Additional useful features

These are candidates for later phases. Keep the architecture extensible
but do not let them delay the core product.

## 11.1 Task and reminder system

-   Manual tasks.
-   Follow-up reminders.
-   Due dates and priorities.
-   Related contact/property.
-   Recurring reminders.
-   Morning summary.
-   Snooze and complete actions.

## 11.2 Vendor directory

-   Plumbers, electricians, cleaners, landscapers, handymen,
    photographers, inspectors, and other service providers.
-   Contact details.
-   Service categories.
-   Notes.
-   Properties associated with the vendor.
-   No payment/accounting functionality.

## 11.3 Lease date reminders

-   Lease start/end dates.
-   Renewal notice reminders.
-   Inspection reminders.
-   Insurance/document expiration reminders.
-   Vacancy marketing reminders.

Do not implement rent collection or payment status.

## 11.4 Open house tools

-   Open house event creation.
-   Marketing graphic generation.
-   QR code linking to property details.
-   Printable sign-in sheet or digital attendee form.
-   Attendee contact records, subject to appropriate consent/privacy
    notices.
-   Follow-up draft generation.
-   Event history.

## 11.5 AI assistant

A future chat interface inside the dashboard could support requests such
as: - "What needs my attention today?" - "Show me all active rentals." -
"Draft a birthday email for Jamie." - "Create an available rentals
post." - "Which leases expire in the next 90 days?" - "Prepare a
neighborhood newsletter draft." - "Summarize the latest Google
reviews." - "Find contacts I have not followed up with recently."

Implement the assistant with narrowly scoped backend tools/functions. It
should not receive unrestricted database credentials.

Potential tools: - `get_today_dashboard_summary` - `search_contacts` -
`get_contact_history` - `get_active_properties` -
`get_upcoming_open_houses` - `get_lease_expirations` -
`create_email_draft` - `generate_marketing_package` -
`generate_property_brochure` - `create_newsletter_draft` -
`get_recent_google_reviews`

The assistant may prepare actions, but sending, publishing, deleting, or
changing important business records requires confirmation and
appropriate authorization.

------------------------------------------------------------------------

# 12. Data model: initial entities

The coding agent should refine this into a normalized relational schema
and migrations.

  -----------------------------------------------------------------------
  Entity/table                        Purpose
  ----------------------------------- -----------------------------------
  `users`                             Dashboard users and roles

  `contacts`                          Clients, prospects, owners,
                                      tenants, vendors

  `contact_types`                     Configurable contact categories

  `contact_type_assignments`          Many-to-many contact/category
                                      relationship

  `properties`                        Canonical property records

  `property_photos`                   Property images and ordering

  `property_contacts`                 Relationships between properties
                                      and contacts

  `property_status_history`           Historical status changes

  `property_events`                   Open houses and other property
                                      events

  `leases`                            Lease dates and related parties; no
                                      payment tracking

  `interactions`                      Contact timeline entries

  `tasks`                             Follow-ups and reminders

  `campaigns`                         Email/newsletter campaign
                                      definitions

  `campaign_recipients`               Audience and recipient state

  `email_drafts`                      Draft, approval, and sending state

  `email_suppressions`                Unsubscribe and do-not-contact
                                      records

  `templates`                         Versioned HTML/CSS template
                                      definitions

  `marketing_jobs`                    Requested output-generation jobs

  `marketing_assets`                  Generated graphics, captions, and
                                      PDFs

  `documents`                         Uploaded and generated documents

  `newsletter_issues`                 Newsletter content and publication
                                      state

  `newsletter_items`                  Individual newsletter
                                      sections/items and sources

  `google_reviews`                    Reviews and response status

  `review_response_drafts`            AI-drafted responses awaiting
                                      approval

  `integration_connections`           OAuth/provider connection metadata

  `automation_runs`                   Scheduled/background job history

  `audit_logs`                        Important user/system actions
  -----------------------------------------------------------------------

Use foreign keys, timestamps, appropriate indexes, and explicit
ownership/visibility rules. Use soft deletion or archival for business
records where history matters.

## 12.1 Important data rules

-   Store money as decimal values, not floating-point numbers.
-   Store dates and timestamps consistently; display local dates in
    `America/Los_Angeles`.
-   Store the source of imported/suggested data.
-   Store whether a field has been broker-confirmed where relevant.
-   Separate internal notes from public listing data.
-   Keep contact consent and suppression state explicit.
-   Keep generated content linked to the property/contact/campaign and
    template version that produced it.
-   Preserve an audit trail for approvals, sends, publishes, and
    important property changes.

------------------------------------------------------------------------

# 13. Backend events and background jobs

Use a job queue or reliable scheduler for work that should not run in a
user's browser request.

Potential domain events: - `PROPERTY_CREATED` - `PROPERTY_UPDATED` -
`PROPERTY_STATUS_CHANGED` - `PROPERTY_PUBLISHED` -
`OPEN_HOUSE_CREATED` - `CONTACT_CREATED` - `CONTACT_UPDATED` -
`CRM_DAILY_CHECK_COMPLETED` - `EMAIL_DRAFT_APPROVED` - `EMAIL_SENT` -
`MARKETING_PACKAGE_REQUESTED` - `MARKETING_ASSET_GENERATED` -
`NEWSLETTER_DRAFT_REQUESTED` - `GOOGLE_REVIEW_RECEIVED`

Potential scheduled jobs: - Daily CRM event check. - Daily upcoming
lease-date check. - Daily task summary. - Google review sync/check,
where authorized. - Newsletter draft creation on configured schedule. -
SEO/website health checks. - Retry failed background jobs.

All jobs must be: - Idempotent. - Logged. - Retryable where safe. -
Observable in the dashboard. - Designed to avoid duplicate emails,
assets, or public posts.

Example property workflow:

``` text
Broker creates property
        |
        v
Validate and save property
        |
        v
Show output checklist
        |
        v
Queue selected production jobs
        |
        +----> Website update (if selected)
        |
        +----> Social graphics and captions (if selected)
        |
        +----> Brochure PDF (if selected)
        |
        +----> CRM email drafts (if selected)
        |
        v
Show results in Approval Inbox
        |
        v
Broker reviews / edits / approves
        |
        v
Publish, send, or download
```

------------------------------------------------------------------------

# 14. API outline

Example endpoints; the coding agent may adjust naming and structure.

## Properties

-   `GET /api/properties`
-   `POST /api/properties`
-   `GET /api/properties/{id}`
-   `PATCH /api/properties/{id}`
-   `POST /api/properties/lookup`
-   `POST /api/properties/{id}/photos`
-   `POST /api/properties/{id}/generate`
-   `POST /api/properties/{id}/publish`
-   `POST /api/properties/{id}/archive`

## Contacts / CRM

-   `GET /api/contacts`
-   `POST /api/contacts`
-   `GET /api/contacts/{id}`
-   `PATCH /api/contacts/{id}`
-   `GET /api/contacts/{id}/timeline`
-   `POST /api/contacts/{id}/interactions`
-   `POST /api/crm/run-daily-check`
-   `GET /api/crm/approval-queue`

## Emails

-   `GET /api/emails/drafts`
-   `GET /api/emails/drafts/{id}`
-   `PATCH /api/emails/drafts/{id}`
-   `POST /api/emails/drafts/{id}/approve-and-send`
-   `POST /api/emails/drafts/{id}/reject`
-   `POST /api/emails/drafts/{id}/snooze`

## Marketing

-   `GET /api/marketing/assets`
-   `POST /api/marketing/generate`
-   `GET /api/marketing/jobs/{id}`
-   `GET /api/marketing/templates`
-   `POST /api/marketing/templates`
-   `PATCH /api/marketing/templates/{id}`

## Documents

-   `POST /api/documents/generate-brochure`
-   `POST /api/documents/generate-flyer`
-   `GET /api/documents/{id}`
-   `GET /api/documents/{id}/download`

## Newsletters and reviews

-   `GET /api/newsletters`
-   `POST /api/newsletters/generate`
-   `PATCH /api/newsletters/{id}`
-   `GET /api/reviews`
-   `POST /api/reviews/{id}/draft-response`
-   `POST /api/reviews/{id}/approve-response`

## Public website integration

-   `GET /api/public/properties`
-   `GET /api/public/properties/{slug}`

Public endpoints must return only explicitly approved public fields.

------------------------------------------------------------------------

# 15. Security, privacy, and compliance

This system will contain personal client information and potentially
sensitive property/lease documents.

Minimum requirements: - HTTPS only in production. - Secure
authentication. - Server-side authorization on every private endpoint. -
Role-based access, even if initially there is only one broker user. - No
API secrets in frontend bundles. - Secure OAuth token storage. -
Database backups and recovery plan. - File access controls and signed
URLs for private documents. - Audit logs for sending, publishing,
approvals, and record changes. - Input validation and rate limiting. -
Development data separated from production data. - No real client
information in test fixtures. - Clear retention and deletion policy. -
Avoid sending sensitive documents or personal information to AI unless
necessary and approved. - Review the AI provider's data controls and
retention terms before production use.

## Public marketing safeguards

Before publishing a property or generated marketing item, verify: -
Correct property and address. - Correct price and availability. -
Correct photos and photo usage rights. - Accurate property features and
description. - Correct open house date/time. - Correct broker/business
contact details. - Required California real estate advertising
disclosures. - Fair housing compliance. - No unsupported claims.

All public-facing content must be approved by the broker.

------------------------------------------------------------------------

# 16. Development phases and acceptance criteria

Build incrementally. Each phase should be usable before starting the
next.

## Phase 1 --- Foundation and visual shell

Deliver: - Inspect existing `halcyonca.com` design and document design
tokens. - Login page linked from the existing website. - Authenticated
dashboard shell. - Navigation. - Plain CSS styling matching Halcyon's
branding. - Database connection and migrations. - Basic settings page.

Acceptance: - Broker can log in securely. - Dashboard is responsive. -
Visual design clearly matches the existing Halcyon website. - No
Tailwind dependency.

## Phase 2 --- Property source of truth

Deliver: - Add/edit/archive property. - Property lookup provider
abstraction. - Manual lookup fallback. - Photo uploads and ordering. -
Property status. - Property list/detail screens. - Public website API or
supported CMS integration. - Output checklist after saving.

Acceptance: - Broker can add a property without technical help. - Lookup
results are presented for confirmation, never silently trusted. -
Property can be saved when lookup is unavailable. - Website can display
approved active properties from the canonical database. -
Archived/inactive properties do not appear as active listings.

## Phase 3 --- Marketing Studio

Deliver: - Template system. - Placeholder Halcyon templates. - Social
post/story dimensions. - AI caption generation. - Asset preview and
download. - Approval workflow. - Bulk marketing package.

Acceptance: - A selected property can produce accurate social
graphics. - Text and property facts are populated from verified database
fields. - Broker can edit captions and approve assets. - Generated
content can be downloaded. - Unselected outputs are not generated.

## Phase 4 --- Tri-fold and PDF generation

Deliver: - Placeholder six-panel tri-fold. - Single-page flyer. -
Property photo placement. - QR code option. - Print-ready PDF export.

Acceptance: - A brochure can be generated from a saved property. -
Property information is accurate and data-bound. - PDF dimensions, fold
order, margins, and image resolution are correct. - Template changes can
be made centrally.

## Phase 5 --- CRM and email approval

Deliver: - Contacts and contact categories. - Contact timeline. -
Birthday/anniversary/holiday workflows. - Morning scheduled check. -
Draft generation. - Email integration. - Approval/reject/edit/send
flow. - Suppression and unsubscribe handling.

Acceptance: - Daily check creates only eligible, non-duplicate drafts. -
Broker can edit, approve/send, reject, and snooze. - No email sends
without approval. - Sent status and failures are recorded.

## Phase 6 --- Neighborhood newsletters and Google reviews

Deliver: - Newsletter template and draft workflow. - Source-linked local
content. - Audience selection. - Google Business Profile integration if
approved/available. - Review notifications. - AI response drafts. -
Review request workflow.

Acceptance: - Newsletter content has source references and broker
review. - Review responses are not posted without approval. - Review
requests are not incentivized or selectively gated. - Integration
failures have a manual fallback.

## Phase 7 --- SEO and business assistant

Deliver: - SEO metadata management. - Sitemap and property page health
checks. - Search Console integration if available. - Local content
calendar. - AI dashboard assistant with scoped tools. - Additional
reports and automation.

Acceptance: - SEO checks identify missing/incorrect metadata and
technical issues. - AI answers are grounded in actual application
data. - AI cannot independently publish, send, delete, or change
sensitive records.

------------------------------------------------------------------------

# 17. Placeholder content and configuration

The implementation should use clearly labeled placeholders until actual
information is supplied.

## Business identity

-   Business name: `Halcyon Real Estate Services`
-   Website: `https://www.halcyonca.com`
-   Broker name: `[CONFIRM: Ginger Couvrette]`
-   Phone: `[CONFIRM BUSINESS PHONE]`
-   Email: `[CONFIRM BUSINESS EMAIL]`
-   DRE/license number: `[CONFIRM CURRENT LICENSE DETAILS]`
-   Logo: `[UPLOAD APPROVED HALCYON LOGO]`
-   Brand colors: `[EXTRACT FROM EXISTING WEBSITE]`
-   Fonts: `[IDENTIFY FROM EXISTING WEBSITE OR APPROVED BRAND ASSETS]`
-   Mailing address: `[CONFIRM BUSINESS MAILING ADDRESS]`

## Development property fixtures

Use synthetic data clearly labeled as test fixtures: -
`[TEST PROPERTY 001: 123 Example Street, Poway, CA]` -
`[TEST PROPERTY 002: 456 Sample Avenue, San Diego, CA]`

Do not use a real listing's details or photos as production fixtures
unless the broker has confirmed permission.

## Development CRM fixtures

-   `[TEST CONTACT: Jamie Smith]`
-   `[TEST CONTACT: Taylor Lee]`
-   `[TEST CONTACT: Morgan Rivera]`

Use fictional emails and phone numbers that cannot accidentally contact
real people.

## Template assets

-   `[HALCYON LOGO]`
-   `[HALCYON BRAND COLORS]`
-   `[HALCYON FONTS]`
-   `[SOCIAL TEMPLATE: JUST LISTED]`
-   `[SOCIAL TEMPLATE: OPEN HOUSE]`
-   `[SOCIAL TEMPLATE: JUST SOLD]`
-   `[SOCIAL TEMPLATE: AVAILABLE RENTALS]`
-   `[TRI-FOLD TEMPLATE]`
-   `[EMAIL SIGNATURE]`
-   `[BROKER HEADSHOT, IF APPROVED]`

------------------------------------------------------------------------

# 18. Explicitly out of scope

Do not build these unless separately requested later:

-   QuickBooks replacement or integration.
-   Rent collection or payment processing.
-   Bookkeeping or accounting.
-   Income/expense tracking.
-   Owner payment distributions.
-   Escrow management.
-   Transaction/closing management.
-   Contingency/deadline management.
-   MLS search or MLS synchronization.
-   Automated public posting without approval.
-   Unofficial Zillow or Google scraping.
-   Tenant payment portal.
-   Full property-owner financial portal.

Lease dates, contact records, property status, maintenance requests, and
non-financial property-management reminders are in scope.

------------------------------------------------------------------------

# 19. First implementation task for the coding agent

Before writing the full application:

1.  Inspect the current `https://www.halcyonca.com` website.
2.  Identify its platform/technology if possible.
3.  Record the logo, colors, fonts, layout, navigation, and visual
    patterns.
4.  Determine how the existing property pages are currently maintained
    and whether a supported CMS/API exists.
5.  Propose the least expensive viable
    hosting/database/authentication/storage/email architecture,
    including free-tier limitations.
6.  Confirm which email provider the broker uses.
7.  Investigate permitted property lookup options. Do not assume Zillow
    has an available unrestricted API.
8.  Produce:
    -   A concise architecture diagram.
    -   Initial database schema.
    -   Frontend route/component structure.
    -   Backend module structure.
    -   Environment-variable template.
    -   A short list of unresolved questions.
9.  Then implement Phase 1 and Phase 2 before proceeding to the
    remaining modules.

The coding agent should not silently make up business details, license
information, branding, client records, template copy, or integration
credentials. Use placeholders and clearly identify what needs
confirmation.

------------------------------------------------------------------------

# 20. Definition of success

The first successful version should let the broker:

1.  Log into a Halcyon-branded dashboard from the existing website.
2.  Add a property and confirm/edit suggested property information.
3.  Select whether it is for sale or rent and set its status.
4.  Upload property photos.
5.  Choose which outputs she wants created.
6.  Have the website updated from the dashboard's property data.
7.  Preview and download branded social graphics.
8.  Generate and download a property tri-fold PDF.
9.  See CRM reminders and AI-generated email drafts each morning.
10. Edit, approve/send, reject, or snooze those drafts.
11. Review neighborhood newsletter drafts and Google review alerts.
12. Complete all of the above without needing to use an AI chat
    interface or understand the underlying integrations.

**The guiding product principle:** Halcyon should have one simple,
branded workspace where the broker enters information once, reviews the
work the system prepares, and remains in control of anything sent or
published.
