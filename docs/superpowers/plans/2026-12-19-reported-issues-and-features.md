# Reported Issues and Features — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix six defects the user hit in the deployed admin/customer portals and add two features (coupon activity + soft delete; no self-role change).

**Architecture:** Express 5 + Prisma 7 backend, Next.js App Router + Redux Toolkit frontend. All work lands on `feature/order-logs-ui`.

**Spec:** none — this plan was written directly from the user's report. Rulings made without a spec are provisional.

## Root cause found before planning

**Issues 1 and 5 are deployment lag, not code defects.** Vercel builds `main`, which is at `26f439b` and predates every commit on `feature/order-logs-ui`. Verified:

- `git show origin/main:Frontend/src/app/admin/tickets/[id]/page.tsx` has **no** `statusLogs`, but the branch page reads `ticket.statusLogs.length` — undefined on the old payload → client-side exception (Issue 1).
- `git show origin/main:Backend/src/app.ts` has **zero** matches for `account/address`, but the branch account page calls it → `No route matches GET /api/v1/account/address` (Issue 5).

Both are fixed by deploying the branch. The plan still hardens them (defensive `statusLogs ?? []`, better error surfaces) so a stale backend degrades gracefully instead of crashing.

## Global Constraints

- Backend runs on **Bun**; never npm. Env `DATABASE_URL_UNPOOLED ?? DATABASE_URL`.
- Money is integer cents; enums uppercase in DB, lowercase on the wire.
- Zod schemas are `.strict()`; validation errors keep the `{ field, message }` 422 problem shape.
- Frontend reuses `ConfirmModal`/`ReasonModal`, `StatusBadge`, `PageHeader`, `EmptyState`, `Skeleton`, `actionClass`/`outlineActionClass`.
- All UI is responsive (mobile-first) and uses design tokens (`border-border`, `bg-card`, `text-muted-foreground`, `rounded-2xl`).
- Commit identity is the user's (`Rasel SHikder`); **no** Co-Authored-By or AI-attribution trailer.
- **Every commit must be pushed to `origin/feature/order-logs-ui`** — no local-only commits.
- A suspended user may sign in but every write returns 403; suspension does not revoke sessions.
- Role tiers: CUSTOMER < STAFF < ADMIN < SUPER_ADMIN.

## Review Focus

1. A ticket whose backend omits `statusLogs` (stale deploy) renders the page instead of crashing → Task 1.
2. An inventory adjustment appears in the product Activity table immediately → Task 2.
3. Every API failure surfaces the server's `detail` text, not a generic string → Task 8.
4. A Super Admin cannot change their own role; the dropdown is disabled for their own row → Task 7.
5. A deleted coupon cannot be edited, re-activated, or deleted again, and disappears after 6 months → Task 6.

---

### Task 1: Ticket detail must not crash when `statusLogs` is missing

**Files:**
- Modify: `Frontend/src/app/admin/tickets/[id]/page.tsx`

**Interfaces:**
- Consumes: `AdminTicketDetailDto` from `@/features/adminTickets/types`.
- Produces: the page renders with `statusLogs` absent.

- [ ] **Step 1: Make the type honest and the read defensive**

In `Frontend/src/features/adminTickets/types.ts`, change `statusLogs: TicketStatusLogDto[]` to `statusLogs?: TicketStatusLogDto[]` (optional — an older backend omits it).

- [ ] **Step 2: Guard the render**

In `Frontend/src/app/admin/tickets/[id]/page.tsx`, derive `const statusLogs = ticket.statusLogs ?? [];` before the JSX and use it in both the `.length` check and the `.map`.

- [ ] **Step 3: Verify**

Run: `cd Frontend && ./node_modules/.bin/tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4: Commit and push**

```bash
git add Frontend/src/app/admin/tickets/[id]/page.tsx Frontend/src/features/adminTickets/types.ts
git commit -m "fix(admin): ticket detail renders when backend omits statusLogs"
git push origin feature/order-logs-ui
```

---

### Task 2: Inventory adjustments must appear in product activity

**Files:**
- Modify: `Backend/src/modules/adminCatalog/service.ts`

**Interfaces:**
- Consumes: existing `listProductActivity(productId)`.
- Produces: activity rows include `entityType: "inventory_level"` entries for the product's variants.

**Root cause:** the activity query filters on `entityType: "product"` and `"product_variant"`. `adjustInventory` writes `entityType: "inventory_level"` with `entityId: "<variantId>:<warehouseId>"`, so those rows never match.

- [ ] **Step 1: Extend the activity filter**

In `listProductActivity`, add a third `OR` branch matching inventory rows for this product's variants:
```ts
{ entityType: "inventory_level", entityId: { startsWith: "" } }
```
is not sufficient — the composite id is `<variantId>:<warehouseId>`, so match each variant id explicitly:
```ts
{ entityType: "inventory_level", entityId: { in: entityIds.map((v) => `${v}:`) } }
```
does not work either (exact match). Use `OR` of `{ entityType: "inventory_level", entityId: { startsWith: `${variantId}:` } }` for each variant id, alongside the two existing branches.

- [ ] **Step 2: Confirm the DTO still renders**

`metadata` for these rows already has `before`, `after`, `delta`, `variantSku`, `reason`, so `ActivityTable` renders them without change.

- [ ] **Step 3: Verify**

Run: `cd Backend && bun run build`
Expected: exit 0.

- [ ] **Step 4: Commit and push**

```bash
git add Backend/src/modules/adminCatalog/service.ts
git commit -m "fix(catalog): include inventory adjustments in product activity"
git push origin feature/order-logs-ui
```

---

### Task 3: Category and brand lists paginate; redesign the add forms

**Files:**
- Modify: `Frontend/src/app/admin/catalog/page.tsx`

- [ ] **Step 1: Add pagination**

Add `const PAGE_SIZE = 10;` and `catPage` / `brandPage` state. Slice each list client-side (`categories.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE)`). Render Previous/Next with a "Page X of Y" label using `outlineActionClass`, **only when the list exceeds one page** (the user asked for it to be hidden otherwise).

- [ ] **Step 2: Improve the add forms**

Give each form a heading with an icon, a helper line, and a full-width submit button. Use `rounded-2xl border border-border bg-card` cards; keep `grid gap-4 sm:grid-cols-2` so they stack on mobile.

- [ ] **Step 3: Verify**

Run: `cd Frontend && ./node_modules/.bin/tsc --noEmit` → exit 0.

- [ ] **Step 4: Commit and push**

```bash
git add Frontend/src/app/admin/catalog/page.tsx
git commit -m "feat(admin): paginate category and brand lists, redesign add forms"
git push origin feature/order-logs-ui
```

---

### Task 4: Fix suspending a customer; show the real error

**Files:**
- Modify: `Frontend/src/app/admin/customers/page.tsx`

**Root cause to check:** the page calls `updateUserStatus` → `PATCH /admin/team/users/:id/status`. The Team mount is `requireAuth, requireAdmin, requireUnsuspended, requireCsrf` — fine for an ADMIN. But `updateUserStatus` also rejects a **non-SUPER_ADMIN** actor acting on an ADMIN/SUPER_ADMIN target, and the customers list is CUSTOMER-only, so that is not it. The likely failure is the deployed backend lacking the route (Issue-5-style), or the response shape. The catch block discards the error.

- [ ] **Step 1: Surface the server's message**

Replace the generic catch with one that reads the API problem detail:
```ts
} catch (cause) {
  const detail =
    typeof cause === "object" && cause !== null && "detail" in cause
      ? String((cause as { detail: unknown }).detail)
      : "Couldn't update this customer.";
  setError(detail);
}
```
Do the same for the `load()` catch.

- [ ] **Step 2: Verify against a running backend**

Start the backend and frontend, sign in as ADMIN, and click Suspend on a customer. Expect the row to flip to Suspended. If it still fails, record the exact HTTP status and body in the report.

- [ ] **Step 3: Commit and push**

```bash
git add Frontend/src/app/admin/customers/page.tsx
git commit -m "fix(admin): surface the real error when suspending a customer"
git push origin feature/order-logs-ui
```

---

### Task 5: Address card degrades gracefully

**Files:**
- Modify: `Frontend/src/app/account/page.tsx`

**Root cause:** on the deployed backend the route 404s, and the page renders a bare "Address unavailable" with no detail.

- [ ] **Step 1: Show the server's detail**

In the address error `EmptyState`, use `description={addressError.detail ?? "…"}` so the user sees `No route matches GET /api/v1/account/address` rather than a generic line. Keep the Retry action.

- [ ] **Step 2: Verify**

`cd Frontend && ./node_modules/.bin/tsc --noEmit` → exit 0.

- [ ] **Step 3: Commit and push**

```bash
git add Frontend/src/app/account/page.tsx
git commit -m "fix(account): show the real address API error"
git push origin feature/order-logs-ui
```

---

### Task 6: Customers can open support tickets

**Files:**
- Modify: `Frontend/src/app/account/layout.tsx`

**Root cause:** `Frontend/src/app/account/tickets/page.tsx` exists and works, but the account nav has only Overview, Orders and Sign out — there is no link to it.

- [ ] **Step 1: Add the nav link**

Add `<Link href="/account/tickets">` with a `MessageSquareText` icon and the label "Support", placed after Orders, matching the existing `navClass` and `aria-current` pattern.

- [ ] **Step 2: Verify in the browser**

Sign in as the demo customer, open `/account`, click Support, open a ticket, confirm it appears in the list.

- [ ] **Step 3: Commit and push**

```bash
git add Frontend/src/app/account/layout.tsx
git commit -m "feat(account): link the customer support ticket page from account nav"
git push origin feature/order-logs-ui
```

---

### Task 7: Super Admin cannot change their own role

**Files:**
- Modify: `Backend/src/modules/adminPeople/service.ts`
- Modify: `Frontend/src/app/admin/team/page.tsx`

**Ruling:** the user asked that "I cannot change my own role" in any dashboard. The backend currently only blocks self-*suspension*, not self-*role change*. Enforce both: a hard 403 in the service (the security boundary) and a disabled control in the UI.

- [ ] **Step 1: Reject self role change in the service**

In `assignRole`, after the target lookup, add:
```ts
if (actor.userId === targetId) {
  throw new ForbiddenError("You cannot change your own role");
}
```
Import `ForbiddenError` if not already imported.

- [ ] **Step 2: Disable the control in the UI**

In `Frontend/src/app/admin/team/page.tsx`, derive `const isSelf = (u: AdminUserDto) => u.id === currentUser?.id;` and pass `disabled={busyId === user.id || isSelf(user)}` on the role `<select>`, with a title/aria hint "You cannot change your own role."

- [ ] **Step 3: Verify**

`cd Backend && bun run build` → exit 0. `cd Frontend && ./node_modules/.bin/tsc --noEmit` → exit 0.

- [ ] **Step 4: Commit and push**

```bash
git add Backend/src/modules/adminPeople/service.ts Frontend/src/app/admin/team/page.tsx
git commit -m "feat(team): prevent changing your own role"
git push origin feature/order-logs-ui
```

---

### Task 8: Global API error detail

**Files:**
- Modify: `Frontend/src/lib/api/errors.ts`
- Modify: `Frontend/src/lib/api/client.ts`

**Interfaces:**
- Produces: every thrown API error carries `detail` from the server problem document.

- [ ] **Step 1: Audit the error path**

Confirm `toApiProblem` preserves `detail` when the response body is a problem document (`{ title, detail, status }`) and falls back to a readable message when it is not (HTML error page, empty body, network failure). Patch it if any path returns a generic string while the server supplied `detail`.

- [ ] **Step 2: Verify**

`cd Frontend && ./node_modules/.bin/tsc --noEmit` → exit 0. `npx vitest run` → existing tests pass.

- [ ] **Step 3: Commit and push**

```bash
git add Frontend/src/lib/api/errors.ts Frontend/src/lib/api/client.ts
git commit -m "fix(api): preserve server error detail across the client"
git push origin feature/order-logs-ui
```

---

### Task 9: Coupon activity log and soft delete

**Files:**
- Modify: `Backend/prisma/schema.prisma`
- Create: migration `add_coupon_soft_delete`
- Modify: `Backend/src/modules/coupons/{service,routes,schemas}.ts`
- Modify: `Frontend/src/app/admin/coupons/page.tsx`

**Ruling:** "deleted" is a soft delete (`deletedAt` timestamp), not a hard `DELETE`. A deleted coupon is read-only and is hard-removed after 6 months. Because there is no scheduler in this build, the purge runs opportunistically on each list request (delete rows where `deletedAt < now - 6 months`). Cost if wrong: a coupon could be purged on a different cadence than the user imagined — but only for rows already deleted.

- [ ] **Step 1: Schema**

Add to `model Coupon`:
```prisma
deletedAt DateTime? @map("deleted_at")
createdById String? @map("created_by_id")
```
Run `cd Backend && bunx prisma migrate dev --name add_coupon_soft_delete`.

- [ ] **Step 2: Service — soft delete and purge**

- `deleteCoupon` sets `deletedAt = new Date()` instead of `prisma.coupon.delete`.
- `listCoupons({ scope })` where `scope` is `"available" | "deleted"`: available = `deletedAt: null`; deleted = `deletedAt: { not: null }`.
- On every list call, first purge `deletedAt < now - 6 months` (hard delete).
- Every mutation (`update`, `delete`) rejects when `deletedAt` is set, with `ConflictError("This coupon was deleted and is read-only")`.
- Write an `AuditLog` row (`coupon.create` / `coupon.update` / `coupon.deactivate` / `coupon.delete`) including `createdById` on create.

- [ ] **Step 3: Routes and schema**

Add `GET /admin/coupons?scope=available|deleted`. Extend the create schema to record the actor id. Keep `.strict()`.

- [ ] **Step 4: Frontend**

Two tabs (Available / Deleted). Deleted rows are read-only: no edit, deactivate or delete controls, and a muted style. Available rows show active/inactive plus Delete (soft). Replace `window.confirm` with `ConfirmModal`. Show the actor and timestamp per row.

- [ ] **Step 5: Verify**

`cd Backend && bun run build` → exit 0. `cd Frontend && ./node_modules/.bin/tsc --noEmit` → exit 0.

- [ ] **Step 6: Commit and push**

```bash
git add Backend/prisma Backend/src/modules/coupons Frontend/src/app/admin/coupons/page.tsx
git commit -m "feat(coupons): activity log and soft delete with 6-month purge"
git push origin feature/order-logs-ui
```

---

### Task 10: Whole-branch verification and deploy

- [ ] **Step 1: Tests**

`cd Backend && npx vitest run tests/unit` → 113+ pass.
`cd Frontend && npx vitest run` → 41+ pass.

- [ ] **Step 2: Browser verification**

With both servers running, use Playwright to confirm every fix: ticket detail loads, inventory adjust appears in activity, catalog pagination, customer suspend, address error text, customer ticket link, self-role disabled, coupon tabs and read-only deleted rows.

- [ ] **Step 3: Push and report**

Every commit already pushed per task. Report the branch head SHA and confirm the Vercel deployment must build from `feature/order-logs-ui` (or the branch merged to `main`) for Issues 1 and 5 to disappear in production.

---

## Outcome (as executed)

All six issues and both features shipped on `feature/order-logs-ui`.

**Root cause of three reports was deployment lag, not code.** Vercel builds
`main` (`26f439b`), which predates the branch. Verified: `origin/main` has no
`statusLogs` field and no `/account/address` route. Issues 1, 4 and 5 persist in
production until the branch is deployed or merged.

**Rulings taken:**

- Coupon "delete" is a soft delete (`deletedAt`), purged opportunistically on
  each list call since this build has no scheduler.
- Self-role change is blocked server-side with `403`, not merely disabled in the
  UI — a disabled control is not a security boundary.
- Task 8 (global API error detail) found nothing to fix; `normalizeApiError`
  already preserved the server's `detail`. No cosmetic commit was made.
- Issue 4's defect was the discarded error message, not the request: the PATCH
  already returned 200 on this branch.

**Integration tests ran for the first time.** 7 files, 55 tests, all passing,
against local Docker Postgres + Redis. Two stale assertions had to be fixed:
one expected `role: "ADMIN"` to be rejected by the demo schema (it has been
valid since `14acfbc`), and one matched an access token against
`/^[\w-]+$/`, which a dotted JWT can never satisfy. Both were test bugs, not
product bugs.

**Verification caveat:** several browser checks failed initially and were
harness bugs, not app bugs — the confirm button reads "Block" (not "Suspend"),
the coupon create form is inline (not a dialog), and switching roles needs a
fresh browser context.
