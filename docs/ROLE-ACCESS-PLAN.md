# Role & Access Control Plan — yourMate

This is the authoritative spec for the multi-tier back-office and storefront
access model. It is derived from a full audit of the current codebase (see
"Current state" below — every claim there was verified against source, not
assumed). Implementation must not diverge from this file without updating it.

## Current state (audited)

- `Role` enum in `Backend/prisma/schema.prisma` has exactly two values:
  `CUSTOMER`, `STAFF`. There is no `ADMIN` or `SUPER_ADMIN` anywhere yet.
- Guards in `Backend/src/middleware/auth.ts`: `requireAuth`, `requireCustomer`,
  `requireStaff`. The access-token claim check hard-rejects any role other than
  `CUSTOMER`/`STAFF`.
- Frontend mirrors roles as `Role = "CUSTOMER" | "STAFF"` in
  `Frontend/src/features/auth/types.ts`.
- Seeded accounts: `customer@yourMate.test`, `staff@yourMate.test`.
- Route mounting in `Backend/src/app.ts`:
  - `/api/v1/store` — public catalog, cart, checkout, reviews, live-events.
  - `/api/v1/auth` — register, login, refresh, logout, MFA, `/me`.
  - `/api/v1/account` — `requireAuth + requireCustomer` → customer orders, tickets.
  - `/api/v1/admin` — `requireAuth + requireStaff` → orders, coupons, tickets.
- Admin back office covers the **order desk only** (list, get, transition via
  `Backend/src/modules/admin/routes.ts`, guarded by the state machine in
  `Backend/src/orders/order-state.ts`).
- Coupons and tickets have working backend routes but **no frontend pages**.
- Catalog and inventory are **read-only** — there is no create/update product,
  variant, category, brand, or inventory-adjust endpoint at all.
- The `AuditLog` model exists but is never surfaced in any UI.

## Role tiers

Four tiers. Ordered lowest → highest:

1. **CUSTOMER** — storefront buyer.
2. **STAFF** — fulfillment + support. No catalog, no people, no money config.
3. **ADMIN** — everything STAFF has, plus catalog, people, money config,
   reporting, settings.
4. **SUPER_ADMIN** — break-glass. Everything ADMIN has, plus role assignment,
   user deletion / PII erase, global session revoke, security config.

## Business logic behind the split

- **Least privilege / blast radius.** A seasonal support hire can refund a
  ticket and ship an order but cannot delete products, change prices, edit
  users, or assign roles. A leaked STAFF cookie must not be able to alter money
  or catalog.
- **Segregation of duties.** Money-moving (refunds, coupons, prices) and
  people-changing (roles, deletion) actions require a higher tier than the
  person doing daily order work — standard fraud mitigation.
- **Break-glass.** SUPER_ADMIN exists so someone can always recover a locked
  account, rotate a compromised coupon, or fulfill a legal erase request.
- **Enum over permissions table (deliberate).** Single retailer, a handful of
  back-office users. A DB-driven `Permission`/`RolePermission` RBAC is
  over-engineering here. Extend the enum and gate routes by tier. If per-user
  custom permissions are wanted later, that is a separate piece of work.

## Pages, features, actions per role

### CUSTOMER (storefront)
- Home, product listing, product detail — browse, view reviews, filter.
- Cart — add/update/remove line items.
- Checkout — address, shipping method, coupon, place order (idempotent).
- Login / Register — auth, optional MFA enrollment.
- Account dashboard — profile, addresses.
- Account → Orders — view own orders, cancel own order (only while
  `pending`/`confirmed`), reorder.
- Account → Tickets — open, reply, view thread.

### STAFF (back office)
- Admin login.
- Order desk (list + detail) — view all orders, transition order via state
  machine, add internal note.
- Returns & refunds — refund a `completed` order (triggers provider refund).
- Tickets — view all, reply, transition open→in_progress→resolved→closed.
- Customers (read-only) — look up a customer, view their order/ticket history.
- Inventory (view) — see stock levels, no adjustments.

### ADMIN (back office)
- Everything STAFF has (inherits).
- Coupons (backend mounted, **UI to build**) — create/edit/deactivate; set
  percent-off bps, flat amount, min subtotal, max redemptions, expiry.
- Products — create/edit/archive product + variants (SKU, price, status
  DRAFT→ACTIVE→ARCHIVED).
- Categories / Brands — CRUD hierarchy, CRUD brands.
- Inventory management — adjust stock, restock, view movement ledger.
- Customers (manage) — edit profile, deactivate/suspend.
- Staff & admin management — invite/deactivate STAFF and ADMIN, assign roles.
- Reporting / analytics — sales, revenue, top products, low stock.
- Audit log — view immutable action trail.
- Settings — store name, tax rate (basis points), shipping rates, SMTP/payment
  config.

### SUPER_ADMIN (break-glass)
- Everything ADMIN has.
- Manage other SUPER ADMINS.
- Assign/revoke the ADMIN role (the sensitive escalation action).
- Delete/merge users, purge customer PII (GDPR/CCPA erase).
- Rotate/force-expire any refresh session, force global logout.
- Access & restore audit log, export full data.
- Modify roles/permissions model and global security config.
- Override any terminal state in emergencies (e.g. un-refund via a
  compensating ledger entry, never a silent status rewrite).

## Permission matrix

✓ allowed, — not applicable, ✗ denied.

| Capability | Customer | Staff | Admin | Super Admin |
|---|:--:|:--:|:--:|:--:|
| Browse / buy | ✓ | ✓ | ✓ | ✓ |
| Own order cancel | ✓ (pending/confirmed) | — | — | — |
| View all orders | ✗ | ✓ | ✓ | ✓ |
| Transition order | ✗ | ✓ | ✓ | ✓ |
| Refund order | ✗ | ✓ | ✓ | ✓ |
| Support tickets (all) | ✗ | ✓ | ✓ | ✓ |
| Coupons create/edit | ✗ | ✗ | ✓ | ✓ |
| Products/variants CRUD | ✗ | ✗ | ✓ | ✓ |
| Inventory adjust | ✗ | ✗ | ✓ | ✓ |
| Edit customers | ✗ | ✗ | ✓ | ✓ |
| Assign roles | ✗ | ✗ | ✗ | ✓ |
| Delete users / erase PII | ✗ | ✗ | ✗ | ✓ |
| Force logout all sessions | ✗ | ✗ | ✗ | ✓ |
| Change security config | ✗ | ✗ | ✗ | ✓ |

## Enforced business rules

These must live in backend services, not only in the UI.

1. **Role escalation is Super-Admin-only.** No ADMIN can create an ADMIN. Only
   SUPER_ADMIN can grant/revoke ADMIN.
2. **Self-protection.** Cannot demote, deactivate, or delete the last active
   SUPER_ADMIN (prevents lockout).
3. **Order transitions** go only through the `ALLOWED` map in
   `Backend/src/orders/order-state.ts`. Never raw status writes.
4. **Refund** allowed only from `completed`, is terminal, and calls the payment
   provider `refund()`. Under the `simulated` provider it must never claim real
   money moved.
5. **Inventory adjust** writes an `InventoryMovement` ledger row and updates
   `InventoryLevel.onHand` — auditable, never a bare update.
6. **Catalog is soft-delete.** Products archive (`ARCHIVED`), never hard-delete,
   so historical `OrderItem` references stay valid.
7. **Every privileged mutation** writes an `AuditLog` row with actor, action,
   target, before/after, IP.
8. **Frontend hides, backend enforces.** Hiding a button in React is UX only;
   every `/admin` route re-checks role server-side. CSRF is already required on
   unsafe methods.

## Implementation phases

Order matters — each phase is a dependency for the next.

- **Phase 0 — Role model (foundation).** Add `ADMIN`, `SUPER_ADMIN` to the
  `Role` enum + Prisma migration. Generalize `requireStaff` into
  `requireRole(...tiers)` and add `requireSuperAdmin`. Update the token-claim
  check and frontend `Role` type. Seed admin + super-admin accounts. Gate the
  `/admin` mount at ADMIN+, split a `/admin/staff` mount for the STAFF tier.
- **Phase 1 — Close existing gaps.** Build admin UI for coupons and tickets
  (routes mounted). Build the MFA frontend UI (backend-only today).
- **Phase 2 — Catalog & inventory admin (largest new build).** Backend write
  routes for products, variants, categories, brands, inventory adjust (with
  movement ledger). Admin UI: product editor, category/brand manager,
  inventory manager.
- **Phase 3 — People & access.** Customer management UI (view/edit/suspend).
  Staff/admin invitation + role assignment (Super-Admin gated, enforce rule 2).
  Audit-log viewer.
- **Phase 4 — Reporting, settings, hardening.** Analytics dashboard, store
  settings. Rate-limit sensitive admin routes, verify cookie/CORS/CSRF in the
  target environment, full type-check + build + test + a11y pass.

## Deployment & environment constraints

- The app is **hosted on Vercel**. Do not introduce Docker at any point.
- Backend and frontend dev servers may already be running. Check first; if a
  server is not running, start it (backend: `bun run dev` in `Backend/`,
  frontend: `bun run dev` in `Frontend/`). The backend uses Bun, never npm.
- The frontend talks to the backend over a same-origin `/api/v1` proxy
  (rewrite in `Frontend/next.config.ts` to `http://localhost:4000`). Production
  must use a reviewed rewrite or reverse proxy, not a hardcoded localhost.