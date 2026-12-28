# Halcyon Calendar — Product Requirements

## 1. Product overview

Implement a native calendar and appointment management system in the existing Halcyon dashboard. It should provide the useful parts of a simplified Outlook Calendar: individual schedules, shared business scheduling, event assignments, invitations, and attendee responses.

The calendar is part of the existing private Halcyon application. Reuse its Next.js frontend, TypeScript, Supabase database, invite-only authentication, active dashboard membership, RLS policies, and Resend integration.

No Outlook, Google Calendar, Microsoft Graph, external calendar synchronization, or external calendar publishing is required. No AI functionality is required.

Read this specification alongside the existing Halcyon product brief and coding agent guide. Implement in small, verified steps. Do not change unrelated functionality, introduce dependencies or services without approval, or deploy unapproved changes.

## 2. Roles and permissions

Reuse the existing `dashboard_users` membership and roles: `owner`, `admin`, and `member`. Inspect the existing schema, role constraints, invitation workflow, and authorization checks first. The owner and administrator accounts already exist. Verify that the member role is supported end-to-end and that it can be provisioned through the existing invite-only flow; implement missing calendar-specific permission checks without creating a second identity system.

| Capability | Owner | Admin | Member |
| --- | --- | --- | --- |
| View own calendar | Yes | Yes | Yes |
| Create and manage own events | Yes | Yes | Yes |
| View the full calendars of members | Yes | Yes | Own only |
| View the full calendars of administrators | Yes | Yes | No |
| Invite other registered users | Yes | Yes | Yes |
| Invite external attendees | Yes | Yes | Yes |
| Accept or decline invitations | Yes | Yes | Yes |
| Directly assign events to other users | Yes | Yes | No |
| Manage events they organize or directly assign | Yes | Yes | Own organized events only |
| Edit another person's unrelated personal event simply because they can view it | No | No | No |

**Visibility is separate from attendance and editing rights.**

- Owners and admins can open the full calendars of all active members and other admins, including their personal events, even when not invited to those events. They can see the event name, date, time, description, location, and other authorized event details.
- Viewing someone else's calendar does not add the viewer as an attendee, organizer, invitee, or assignee. It must not create an invitation, send an email, or change any response status.
- Other users' events do not automatically populate the viewing owner/admin's personal calendar or Today agenda. They appear when viewing that person's calendar or intentionally enabling a team-calendar overlay.
- Calendar visibility alone does not grant permission to edit, cancel, delete, or respond to another person's events.
- Members can view their own calendar and events they organize, are assigned to, or are invited to. A member cannot browse another user's full schedule.
- The explicit oversight permission covers member and administrator calendars. An administrator does not receive blanket access to the owner's calendar by default; owner events that the administrator organizes or participates in remain accessible through normal event permissions. Ask the project owner before extending oversight to the owner's entire calendar.
- Users should be told in the interface that their Halcyon schedules can be viewed by authorized owners and administrators. Do not label a personal event as hidden from those roles.
- Related CRM contact and property details remain subject to their existing access policies; calendar visibility must not expose unrelated private records.

Enforce all permissions in database policies and server-side operations. Hiding a UI control is not authorization. The existing membership and session restrictions apply to calendar data and invitation operations.

## 3. Individual calendars

Every active dashboard user has an individual calendar. A calendar is a view of the user's organized events, directly assigned events, and accepted invitations, not a separate duplicate set of event records.

When a user creates an event with no other attendees, the event appears on that user's calendar only. It does not invite anyone else. Owners and administrators may view it when browsing calendars to which they have oversight access.

Users can create, view, edit, and cancel their own organized events. Attendees cannot change the organizer's event details simply by accepting.

### Example

A member creates a personal reminder for Monday at 9 AM. It appears on their own calendar. An admin can open the member's schedule and see the reminder, but the admin is not invited, receives no notification, has no response to submit, and does not see the reminder in their own Today agenda.

## 4. Direct event assignment

Owners and administrators can create an event and directly assign it to one or more active registered dashboard users.

- A direct assignment immediately appears on each assigned user's calendar. No acceptance is required.
- Record who created/assigned the event and which users are assigned.
- Distinguish directly assigned events from invitations requiring a response.
- The assigned users may view the event; the organizer retains edit/cancel authority.
- Members cannot directly assign events to another user, including through crafted API requests or direct database writes.
- Owners and administrators may also choose to send a normal invitation instead of directly assigning someone.

Example: The owner schedules a property inspection on Tuesday at 10 AM and assigns it to a member who will attend. It immediately appears on that member's calendar. The organizer can update or cancel the inspection later.

## 5. Internal event invitations

Every active dashboard user, including members, can invite other registered Halcyon users to an event.

1. The organizer creates the event and selects required attendees from the active dashboard user list.
2. The event appears on the organizer's calendar.
3. Internal attendees receive a pending invitation in their dashboard.
4. The invited user may accept or decline their own invitation.
5. Only accepted invitations appear on the recipient's personal calendar. Pending invitations are visible in the invitation queue; declined invitations stay off the personal calendar.
6. The organizer can see the response status of each attendee.

Owners and administrators browsing a user's calendar must not be able to respond on that user's behalf merely because they can see the calendar.

Internal invitations must have an in-application notification or pending-invitation queue. An additional email notification for a registered user may be offered through an explicit send action if approved; in-app receipt and RSVP must not require email.

Record the organizer, invitation/assignment mode, attendee identity, response status and timestamps. Prevent duplicate attendees, duplicate invitations and duplicate calendar entries.

## 6. External attendees

People who do not have Halcyon dashboard accounts can also be required attendees.

Provide an attendee selector that supports:

- Searching active registered dashboard users.
- Selecting authorized CRM contacts with a usable email address.
- Manually entering a valid external email address.

Resolve a registered attendee as an internal user when possible. Do not create duplicate internal and external invitations for the same person.

Send external invitations through the existing Resend integration when the organizer explicitly chooses to send them. The invitation should include:

- Event name and organizer.
- Date, start/end time, and timezone.
- Location, if supplied.
- Event description.
- An appropriate reply address or instructions for responding.

Only include information intended for that recipient. Do not include unrelated CRM notes, internal identifiers, private links or other attendees' email addresses unnecessarily.

Preserve the currently approved Resend test-mode/production-mode controls, recipient validation, sending protections and explicit approval requirements. Use test recipients during development. Event creation and calendar visibility must not silently send messages.

In the initial release, external recipients receive an email and the organizer may manually record their responses. They do not need to register for Halcyon. A public RSVP endpoint, calendar attachment and external calendar synchronization are out of scope unless approved later.

Track invitation delivery status separately from attendance: a successful send is not acceptance. Record send failures and allow a controlled retry without accidental duplicate messages. Explicitly confirm external update/cancellation emails.

## 7. Event fields

| Field | Requirement |
| --- | --- |
| Event ID | Automatically generated; stable canonical identity |
| Event name/title | Required |
| Date | Required |
| Start time | Required unless all-day |
| End time | Required unless all-day |
| All-day event | Optional |
| Description | Optional |
| Location | Optional |
| Event category | Optional |
| Organizer | Automatically recorded from the authenticated user |
| Required attendees | Optional; multiple internal or external attendees |
| Associated property | Optional |
| Associated CRM contact | Optional |
| Attendee status | Pending, accepted, declined or directly assigned; tracked per attendee |
| Event status | Active or canceled |
| Created/updated timestamps | Automatically recorded |

Use `America/Los_Angeles` as the default display timezone, store timed events consistently, and handle daylight saving time and all-day dates correctly. Validate end time after start time. Support events spanning multiple dates where applicable. Prevent invalid recipient input, duplicate attendee entries, and unsafe content. Allow overlapping appointments, but a non-blocking conflict indicator may help users identify scheduling conflicts.

## 8. Event categories

Provide simple color-coded categories, with readable labels that do not rely on color alone:

- Client meeting
- Property showing
- Open house
- Property inspection
- Maintenance appointment
- Closing
- Lease-related event
- Office meeting
- Personal reminder
- Other

Keep category styling consistent with Halcyon's existing visual design.

## 9. Integration with existing property and CRM records

Automatically display relevant information already stored in the existing database, without creating duplicate editable calendar records for those source events.

Potential sources:

- Property events, especially open houses.
- Client birthdays.
- Home purchase anniversaries.
- Holidays.
- Closing and lease-up milestones.
- CRM follow-ups.
- Upcoming Google review requests.

Inspect actual implemented schema and features before adding each source; do not invent lease or task fields that do not exist. Represent recurring birthdays/anniversaries using the existing date logic when available.

Present these as a separate **Business & CRM** overlay, restricted to users who are authorized to view those source records. Derived events should follow existing assignments and permissions where applicable. Do not indiscriminately put every CRM event on every person's personal calendar.

A derived event should link to its source where permitted. Changes or deletions in the authoritative source record are reflected in the calendar. Avoid duplicate entries from linked reminders, drafts and property events.

Do not alter the existing daily CRM job or email approval workflow merely to display an event.

## 10. Calendar interface

Add a **Calendar** item to the existing authenticated dashboard navigation.

Provide:

- Monthly calendar view.
- Weekly calendar view.
- Chronological agenda/list view.
- Today button, previous/next period navigation.
- Create Event button.
- Clear event titles, time, and category indicators.
- Event detail and editing controls according to permissions.
- Required attendee selector with internal/external attendee distinction.
- Organizer view of attendee responses.
- Pending invitations area with accept/decline controls.
- Individual calendar and Business & CRM overlay filters.

### Owner/admin calendar browsing

Add a user selector or calendar sidebar for owners and administrators. They can select:

- **My Calendar:** their own organized, accepted and assigned events.
- **Another user's calendar:** the complete calendar of a member or administrator they are authorized to oversee.
- **Team calendar:** optionally overlay selected authorized users' calendars, making clear whose appointment each event belongs to.

Show whose calendar is currently open. Use distinct labels or colors for combined views, and render a shared event only once in a combined view where practicable while indicating the relevant attendees.

When browsing another person's calendar, show event details without treating the viewer as a participant. Create/assign actions must explicitly identify the intended attendee; viewing the calendar must not silently assign anyone. Unrelated events remain read-only.

Members do not get the full-team browsing control. They have their personal calendar and any authorized business overlay.

Use plain CSS or CSS Modules, preserve Halcyon branding, and keep the layout easy to navigate on phones and computers. Do not introduce a new calendar UI dependency without approval.

## 11. Today dashboard integration

Add an **Upcoming Events** section for the signed-in user's own upcoming organized, accepted and directly assigned appointments.

Add a prominent **Event Invitations** section or count for pending invitations, with accept/decline actions.

A calendar that an owner/admin merely has permission to view must not generate personal agenda entries, RSVP prompts or participant notifications for that viewer.

Keep calendar invitations separate from the existing marketing email approvals queue. Reuse the dashboard's existing styling and navigation.

## 12. Event lifecycle

Use one canonical event with linked attendee records.

- Editing an event updates its organizer's view, accepted attendees' views and directly assigned users' views without copying the event.
- Pending invitees can see updated details before responding.
- An organizer can add or remove participants subject to their role. A member may invite, but cannot directly assign.
- Attendees may respond only for themselves, and cannot edit or cancel the entire event.
- An organizer, or an explicitly authorized administrator managing an event they assigned, can edit or cancel it. Administrative oversight access alone is read-only.
- Canceling an event removes it from active calendars and pending invitations; affected internal participants receive a cancellation notice. Retain enough event state to prevent stale invitations and duplicate sends.
- External update/cancellation emails require an explicit send action.
- If a user is deactivated, revoke calendar access immediately and prevent new invitations/assignments to that account. Preserve necessary event history.

## 13. Technical requirements

- Use the existing production Next.js/TypeScript frontend, Supabase PostgreSQL, Auth, dashboard membership/RLS model and Resend service.
- Introduce only the necessary additive, version-controlled database changes for manual events, attendee associations, invitations, responses and any required notification/delivery state.
- Keep one canonical event record. Do not implement a copy-per-calendar data model.
- Tie internal participants to the existing authenticated user/member identity, not a trusted client-supplied role or email string.
- Enforce visibility, assignment, invitation, RSVP and mutation rules at the application and database layers. Prevent privilege escalation through direct Data API access or manipulated role/organizer/attendee fields.
- Keep existing eight-hour application/session-age RLS enforcement intact for calendar tables and routes. Inactive or uninvited Auth accounts must not access calendar records.
- Ensure oversight SELECT access does not implicitly grant UPDATE/DELETE/RSVP rights or allow assignments by regular members.
- Do not use service-role credentials for ordinary calendar operations. Any necessary trusted system operation must be narrowly scoped and independently authorized.
- Validate external emails, event details and time ranges. Escape content in email templates; avoid exposing tokens, private event data or recipient details in logs.
- Keep all calendar data and routes private to the dashboard. Do not add a public calendar feed or public event API.
- Preserve existing feature behavior and avoid unrelated architecture changes, paid services or dependencies.
- Review proposed migrations before applying them to the shared Supabase database. Do not delete or reset existing data.
- No third-party calendar integration, AI, or complex recurring-event editing engine is required for the initial release.

## 14. Acceptance criteria

Use controlled accounts and synthetic data. Verify actual server/database authorization, not just the visual behavior.

1. An owner, admin and member can each create and manage their own calendar events.
2. A member's personal event appears only on their personal calendar and any explicitly authorized oversight view.
3. Owners and admins can open the full calendars of members and other admins, including personal events and details.
4. Browsing another person's event does not create an attendee association, invitation, RSVP, email, or personal Today agenda item for the viewer.
5. A member cannot browse another user's full calendar, including by direct API/SQL-backed Data API request.
6. An admin cannot edit an unrelated personal event merely because it is visible through oversight.
7. Owners/admins can directly assign an event; it appears immediately in assigned users' calendars.
8. Members cannot directly assign an event, even through manipulated requests or direct database access.
9. Members can invite other users; invitations remain pending until the recipient accepts or declines.
10. Accepting an invitation adds the event once to the recipient's calendar; declining keeps it off that calendar.
11. Only the corresponding internal attendee can submit their RSVP.
12. Shared events update consistently and disappear from active calendars when canceled.
13. External test invitations contain correct verified event details, respect the existing email sending safeguards, and cannot be accidentally duplicated.
14. External attendees do not require a Halcyon account.
15. Existing property and CRM calendar sources populate according to authorized visibility and update with their source records.
16. Anonymous, expired-session, inactive and unauthorized accounts cannot read or mutate calendar data.
17. Calendar displays timed/all-day events correctly in Pacific time, including date boundaries and daylight-saving transitions.
18. Calendar views, attendee selectors and invitation controls work on mobile and desktop.
19. TypeScript, targeted lint, production build, relevant database/RLS tests and actual application workflows are verified without breaking existing functionality.

## 15. Recommended implementation sequence

1. **Foundation and permissions:** Inspect existing membership roles and schema; design the smallest calendar data model and RLS policies; obtain approval for migration/dependency choices; verify role enforcement.
2. **Calendar and event management:** Implement individual calendars, administrator oversight browsing, calendar views, event creation/edit/cancel, assignments, source overlays and Today agenda.
3. **Invitations and notifications:** Implement internal pending invitations, accept/decline, attendee response tracking, external Resend invitations and safe update/cancellation behavior.
4. **Acceptance and release:** Test multi-user workflows and authorization boundaries with controlled accounts, verify desktop/mobile UI, update the product brief/coding guide and obtain approval before production deployment.

Work one stage at a time. At each checkpoint, record changed files, migrations, tests, results, limitations and decisions requiring approval. Stop and wait before advancing. Do not claim a permission or workflow is verified without testing it.
