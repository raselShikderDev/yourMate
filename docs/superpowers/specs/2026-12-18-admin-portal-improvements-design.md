# Admin & Account Portal Improvements — Design

## Intent

Six user-reported issues in the yourMate back-office and customer portals. The
shared goal is a more reusable, better-looking, fully responsive UI with proper
confirmation gates on every consequential change, and honest audit history for
people and tickets.

## Decisions confirmed by the user

1. **Blocked users log in but cannot act.** Suspension no longer blocks sign-in
   or the /me check; it blocks every *write* action (403) while the account can
   still view read-only data. Existing sessions are NOT revoked on block.
2. **Block/unblock and role gating.** Admins and Super Admins can block/unblock
   **staff**; only **Super Admins** can block/unblock **admins** and change any
   role. The Team page becomes visible to ADMIN (for status) with the role
   dropdown rendered only for SUPER_ADMIN. Customers stay blockable by ADMIN+.
3. **Admin nav = sidebar (desktop) + slide-in drawer (mobile).**

## Issues → work items

### Issue 3 — Quick sign-in label mismatch
The role picker card order is `Customer, Staff, Super Admin, Admin`; the header
badge label is derived from `user.role`. Reorder `DEMO_ROLE_CARDS` to tier order
(Customer, Staff, Admin, Super Admin) and centralize the role label into one
`roleLabel()` helper used by both the header badge and the demo modal so they
can never disagree. Backend `demoLogin` self-heal already returns the matching
role.

### Issue 4 — Category page layout
Rebuild `admin/catalog/page.tsx`: a responsive top "quick add" row with the
**Add category** and **Add brand** forms side by side (stack on mobile), and the
Category / Brand lists below in a responsive two-column grid. Replace the two
`window.prompt` renames with a small inline edit form or a reusable modal.

### Issue 5 — Team roles & status with confirmation
- `admin/team/page.tsx`: replace the instant `<select>` role change with a
  **ReasonModal** confirmation. The role dropdown is rendered only for
  SUPER_ADMIN; an admin sees a read-only role badge.
- Add **Block / Unblock** action for every back-office user (staff blockable by
  ADMIN+, admins & super-admins blockable by SUPER_ADMIN only), each behind a
  confirmation modal. Blocking sets `suspended`, unblocking clears it.
- Customers page: replace `window.confirm` with the shared `ConfirmModal`.
- Backend: extend `adminPeople` to (a) allow ADMIN+ to suspend/reinstate STAFF,
  (b) keep SUPER_ADMIN-only for ADMIN/SUPER_ADMIN targets and role assignment.
  `suspended` no longer blocks sign-in (issue 1 decision) — remove the suspend
  gate from `login`/`demoLogin`; instead enforce suspension in a write-guard
  middleware. Update `updateCustomer` → general `updateUser` semantics.

### Issue 6 — Ticket activity history
- Prisma: add `TicketStatusLog` model (ticketId, fromStatus, toStatus,
  actorUserId, reason, createdAt) mirroring `OrderStatusLog`.
- Backend: `transitionTicket` accepts a **reason** (required) and records a
  `TicketStatusLog` + `AuditLog` entry; reply and create also log an entry.
  Detail DTO exposes `statusLogs` (with actor name/email).
- Frontend: add a "Status history" section on the admin ticket detail page,
  reusing a shared timeline/table. Transition buttons open a **ReasonModal**.

### Issue 7 — Customer portal profile & address
- Backend: new `PATCH /api/v1/account/profile` (firstName, lastName — email not
  changeable, per user) and address CRUD (`GET/PUT /api/v1/account/address`)
  backed by the existing `Address` model. Reuse the checkout address shape.
- Frontend `account/page.tsx`: make the Profile card editable (name fields,
  email read-only) behind the design system; add an Address card that lists,
  adds/edits a shipping address (pre-filled into checkout later — out of scope
  to wire checkout; note it).
- Confirmation modal for the MFA "turn off" and profile save where consequential.

### Issue 8 — Admin nav sidebar + drawer
Replace the wrapping header pill nav in `admin/layout.tsx` with:
- Desktop (lg+): fixed left sidebar, role-aware links, active state, "yourMate"
  brand at top, Sign out at bottom.
- Mobile: top bar with brand + hamburger; a slide-in drawer (role-aware) that
  closes on nav or backdrop click.
- Same layout drives STAFF/ADMIN/SUPER_ADMIN; links filtered by `roleMeets`.

## Non-goals
- No real payments, email, coupons beyond what exists (CLAUDE.md limits).
- Wiring the saved address into checkout pre-fill is noted, not built.
- No multi-tenancy, MFA storefront UI.

## Constraints
- Money stays integer cents. Enums uppercase in DB, lowercase on the wire.
- Strict validation (`.strict()` Zod); keep 422 problem shape.
- Frontend uses Redux Toolkit + shadcn/ui; reuse `ReasonModal`/`ConfirmModal`,
  `StatusBadge`, `PageHeader`, `ActivityTable` where they fit.
- Backend uses Bun, Prisma 7 (migrate via `bunx prisma migrate dev`).
- Commit identity is the user's; no Co-Authored-By trailer; user pushes.

## Approaches considered
- **Role gating**: chose ADMIN+-can-block-staff / SUPER_ADMIN-for-admins (user
  pick) over Super-Admin-only-everything. Reason: matches the stated "Only
  super admin can make changes about staff and admin role" for roles, while an
  admin still manages day-to-day staff status.
- **Suspended semantics**: chose log-in-but-read-only (user pick) over
  cannot-log-in. Reason: the user explicitly said "they can loggin but can not
  do any actions."
- **Ticket history**: reuse the orders `OrderStatusLog` pattern (immutable
  append-only log) over deriving history from `TicketMessage`. Reason: messages
  don't carry status/actor/reason; a dedicated table keeps history honest.

## Left to the builder — resolved

- **Migration name:** `20261218054002_add_ticket_status_logs`, table
  `ticket_status_logs`. Applied.
- **`ActivityTable` vs. a ticket-specific history:** a dedicated table was
  written inside the ticket detail page. `ActivityTable` is shaped around
  product/order `before`/`after` payloads, whereas ticket logs carry
  `fromStatus` → `toStatus` plus a reason, so reusing it would have meant
  reshaping its props for one caller.
