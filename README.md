# yourMate — Production-Grade E-commerce Platform

This is the single canonical reference for engineers, deployers, and reviewers. It
covers architecture, from-scratch local setup, production deployment, environment
configuration, security model, role/access model, testing, and honest known
limitations. Keep this file updated whenever the system changes.

## Project overview

`yourMate` is a single-retailer e-commerce platform architected as a Bun
monorepo with:

- **Backend**: Express 5 REST API with Prisma ORM, PostgreSQL 16 (via Neon), and
  Redis
- **Frontend**: Next.js App Router with React 19, Redux Toolkit, shadcn/ui, and
  Tailwind CSS
- **Hosting target**: Vercel (no Docker in production)
- **Runtime**: Bun (the only JavaScript runtime used; never npm)

## Prerequisites

- [Bun](https://bun.sh/) v1.1 or newer
- Docker (to run PostgreSQL and Redis locally), **or** a hosted Postgres/Redis you
  can point at (production uses Neon DB)

## 1. Get the database and cache running

The local development compose file is disabled and must be renamed first:

```bash
mv not.compose.dev.yml.saved compose.dev.yml
docker compose up -d
```

That starts PostgreSQL (user `yourMate`, db `yourMate_dev`) and Redis. If you
already run Postgres/Redis another way, skip this and point the env at them
instead.

### Production (Vercel)

- Database: **Neon** (postgres://ep generically; no local Docker needed)
- Cache: provided by Vercel or an external Redis service
- No local Docker is required in production

## 2. Configure the backend

```bash
cd Backend
cp .env.example .env
```

Open `Backend/.env` and set these. Generate real secrets — never ship the
example values.

| Variable | What it is | Required? |
|---|---|---|
| `NEON_DATABASE_URL` or `DATABASE_URL` | Postgres connection string | yes |
| `DATABASE_URL_UNPOOLED` | Direct (unpooled) URL for migrations and the seed | yes |
| `REDIS_URL` | Redis connection string | yes |
| `JWT_SECRET` | Signs access tokens (min 32 chars) | yes |
| `REFRESH_SECRET` | Signs refresh-token sessions (min 32 chars) | yes |
| `CSRF_SECRET` | Signs CSRF tokens (min 32 chars) | yes |
| `SEED_CUSTOMER_PASSWORD` | Password for the seeded customer (min 12 chars) | yes |
| `SEED_STAFF_PASSWORD` | Password for the seeded staff user (min 12 chars) | yes |
| `SUPER_ADMIN_EMAIL` | Email for the super-admin owner account (seeded once) | optional |
| `SUPER_ADMIN_PASSWORD` | Password for the super-admin owner account (min 12 chars) | optional |
| `PAYMENT_PROVIDER` | `simulated` (default) or `stripe` | yes |
| `STRIPE_SECRET_KEY` | Required if `PAYMENT_PROVIDER=stripe` | conditional |
| `SMTP_HOST`, `MAIL_FROM` | Optional; enables real email, otherwise logs to console | optional |

### Money

All money is stored as **integer cents** (no floating points). The API
convention is `USD` currency. Do not cast to `float` or `decimal` in code — keep
values as `number` representing cents.

## 3. Install, migrate, seed, run

```bash
cd Backend
bun install
bunx prisma generate
bunx prisma migrate deploy     # apply migrations to your database
bun run seed                   # load sample catalog + users (optional)
bun run dev                    # API on http://localhost:4000

cd Frontend
bun install
bun run dev                    # app on http://localhost:3000
```

The frontend proxies `/api/v1/*` to `http://localhost:4000`, so the API must be
running first. Open http://localhost:3000.

### Health checks

- `http://localhost:4000/api/v1/healthz` — is the API up?
- `http://localhost:4000/api/v1/readyz` — are the database and Redis reachable?

### Seeded accounts (development/testing only)

- **Customer**: `customer@yourMate.test`
- **Staff**: `staff@yourMate.test`
- **Admin**: `admin@yourMate.test` (created if `SEED_ADMIN_PASSWORD` is set)
- **Super Admin**: `superadmin@yourMate.test` (created if
  `SEED_SUPER_ADMIN_PASSWORD` is set)

**Important**: These are non-production accounts. In a real deployment, use
proper user registration and admin invites. Passwords are configured via
environment variables (`SEED_CUSTOMER_PASSWORD`, `SEED_STAFF_PASSWORD`, etc.).

## 4. Role and access model (4 tiers)

Four tiers, each inheriting everything below it:

| Tier | Sees | Adds |
|---|---|---|
| **CUSTOMER** | Storefront + own account | Browse, buy, own orders, own tickets, reviews, MFA |
| **STAFF** | + Orders, Tickets | View/transition all orders, refunds, all tickets |
| **ADMIN** | + Products, Categories, Coupons, Customers, Reports, Settings, Audit log, Team | Catalog CRUD, inventory, coupons, customer management, analytics, settings, audit log, block/unblock **staff** |
| **SUPER_ADMIN** | Team (full) | Invite staff/admins, assign roles, block/unblock **admins**; cannot demote the last active SUPER_ADMIN |

Role escalation and role assignment are Super-Admin-only. An Admin can reach
the Team page to block/unblock staff, but the role dropdown and the invite form
are Super-Admin-only. **No one can change their own role** — `assignRole`
returns `403` for a self-targeted request, and the dropdown is disabled on your
own row. The backend enforces the role on every request; hiding a control in
the frontend is UX only — the server re-checks.

**Blocking (suspension).** A blocked user can still sign in and read data, but
every write (`POST`/`PATCH`/`PUT`/`DELETE`) returns `403`. Reads are allowed.
Suspension does **not** revoke existing sessions; a *demotion* from
SUPER_ADMIN does.

### Role enum (Prisma `schema.prisma:12`)

`Role` = `CUSTOMER` \| `STAFF` \| `ADMIN` \| `SUPER_ADMIN`

Gate functions (Backend `src/middleware/auth.ts`):

- `requireAuth` — validates JWT access cookie; sets `res.locals.auth`
- `requireCustomer` — exact `CUSTOMER` match
- `requireStaff` — `STAFF` or above (ADMIN, SUPER_ADMIN)
- `requireAdmin` — `ADMIN` or `SUPER_ADMIN`
- `requireSuperAdmin` — `SUPER_ADMIN` only

Every privileged mutation writes an `AuditLog` row with actor, action, target,
before/after, IP.

## 5. API surface (base path `/api/v1`)

All paths below are relative to `/api/v1`. Responses use
`application/problem+json` for errors (422 validation, 401 auth, 403 role/CSRF,
409 conflict). Every response has an `X-Request-Id` header for correlation.

### Public storefront endpoints

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/store/categories` | — | `200 { items: Category[] }` | |
| `GET` | `/store/products` | `category?`, `q?`, `page?` (default 1), `pageSize?` (default 12, max 50) | `200 { items, total, page, pageSize }` | Search matches names/descriptions case-insensitively |
| `GET` | `/store/products/:slug` | — | `200 Product`; `404` if missing or not active | Only active products are visible |
| `GET` | `/store/cart` | — | `200 Cart`; initializes guest cookies when needed | Guest uses opaque `cart_token` HttpOnly cookie (30 days) |
| `POST` | `/store/cart/items` | `{ variantId, quantity }` | `200 Cart` | Adds to existing quantity (max 10 per line) |
| `PATCH` | `/store/cart/items/:variantId` | `{ quantity }` | `200 Cart` | Sets quantity of existing line |
| `DELETE` | `/store/cart/items/:variantId` | None | `200 Cart` | Repeating a removal is safe |
| `POST` | `/store/checkout` | `{ address, shippingMethod, email?, couponCode? }` (Idempotency-Key header required) | `201 { id, orderNumber, status, paymentStatus, currency, shippingMethod, subtotalCents, shippingCents, totalCents, items, createdAt }` | Body is **flat** (not wrapped). Strict schema 422s on extra keys. Stock conflicts include `shortSkus`. Simulated provider: order written, payment simulated. No real money moves. |

### Auth endpoints

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `POST` | `/auth/register` | `{ email, password, firstName, lastName }` | `201 { user }`; duplicate email returns `409` | |
| `POST` | `/auth/login` | `{ email, password }` | `200 { user }`; 5/min per IP when Redis available | Customer login merges a live guest cart, capping each line at 10 |
| `POST` | `/auth/refresh` | None; refresh cookie + CSRF header required | `200 { user }`; rotates session cookies. Reuse of a used refresh token revokes its family and returns `401` | |
| `POST` | `/auth/logout` | None; CSRF header required | `204`; revokes the refresh family when the refresh token resolves and clears session cookies | |
| `GET` | `/auth/me` | None; access cookie required | `200 { user }`. `user` is `{ id, email, firstName, lastName, role }` | |
| `POST` | `/auth/mfa/verify` | `{ code }` (during login) | `200` | TOTP verification |
| `POST` | `/auth/mfa/setup` | — (requireAuth) | `200 { secret }` | Generate TOTP secret |
| `POST` | `/auth/mfa/enable` | — (requireAuth) | `200` | Enable MFA (store secret) |
| `POST` | `/auth/mfa/disable` | — (requireAuth) | `200` | Disable MFA (provide current code) |

### Customer account endpoints

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `PATCH` | `/account/profile` | `{ firstName?, lastName? }` | `200 { user }` | Email is **not** changeable; `.strict()` rejects an `email` key |
| `GET` | `/account/address` | — | `200 { items: AddressDto[] }` | The customer's saved shipping addresses |
| `PUT` | `/account/address` | checkout address shape | `200 { address }` | One shipping address per user; upserts the existing row |
| `GET` | `/account/orders` | `page?` (default 1), `pageSize?` (default 20, max 50) | `200` paginated order summaries, scoped to signed-in customer | |
| `GET` | `/account/orders/:orderNumber` | — | `200` order detail | `line2`, `phone`, and item `variantId` can be `null` |
| `POST` | `/account/orders/:orderNumber/cancel` | No body; CSRF required | `200` updated order detail | Only `pending` and `confirmed` orders can be cancelled |
| `GET` | `/account/tickets` | — | `200` ticket list/empty state | |
| `POST` | `/account/tickets` | — | `201` ticket opened | |
| `GET` | `/account/tickets/:id` | — | `200` ticket detail | |
| `POST` | `/account/tickets/:id/reply` | — | `200` reply added | |

### Staff order endpoints (requireStaff)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/admin/staff/orders` | `status?`, `q?`, `page?` (default 1) | `200` paginated order summaries; search matches order number, customer email, or guest email case-insensitively | |
| `GET` | `/admin/staff/orders/:orderNumber` | — | `200` order detail | Staff detail also includes nullable `guestEmail` |
| `POST` | `/admin/staff/orders/:orderNumber/transition` | `{ to, reason }` (nonblank, max 500 chars; CSRF required) | `200` updated order detail | Order transitions only via ALLOWED map in `Backend/src/orders/order-state.ts` |

### Staff ticket endpoints (requireStaff)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/admin/staff/tickets` | `q?`, `page?` | `200` paginated ticket list | |
| `GET` | `/admin/staff/tickets/:id` | — | `200` ticket detail | |
| `POST` | `/admin/staff/tickets/:id/reply` | — | `200` reply added | |
| `POST` | `/admin/staff/tickets/:id/transition` | `{ to, reason }` | `200` ticket moved through lifecycle | `reason` is required (non-blank). Records a `TicketStatusLog` (actor, from→to, reason) plus an audit entry. |

### Coupons (requireAdmin)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/admin/coupons?scope=available\|deleted` | — | `200 { items: Coupon[] }` | Defaults to `available` (active + deactivated). Purges rows deleted more than 6 months ago. |
| `GET` | `/admin/coupons/:id/activity` | — | `200` audit entries | Who created/changed/deleted it, and when |
| `POST` | `/admin/coupons` | `{ code, percentOffBps, amountOffCents, minSubtotalCents, maxRedemptions, expiresAt, active }` | `201` created coupon | Records `createdById` and a `coupon.create` audit entry |
| `PATCH` | `/admin/coupons/:id` | any create field | `200` updated coupon | `409` if the coupon is soft-deleted |
| `DELETE` | `/admin/coupons/:id` | — | `200` soft-deleted coupon | Sets `deletedAt`; never erases. `409` if already deleted |

### Admin catalog (requireAdmin)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/admin/catalog/products` | `page?`, `pageSize?`, `status?` (DRAFT/ACTIVE/ARCHIVED), `q?` | `200 { items, total, page, pageSize }` | |
| `GET` | `/admin/catalog/products/:id` | — | `200` product detail | |
| `POST` | `/admin/catalog/products` | — | `201` created product | Variants, categories, brands each have CRUD |
| `PATCH` | `/admin/catalog/products/:id` | — | `200` updated product | |
| `POST` | `/admin/catalog/products/:id/archive` | — | `200` soft-delete (product archived, never hard-deleted) | |
| `POST` | `/admin/catalog/products/:id/variants` | — | `201` created variant | |
| `PATCH` | `/admin/catalog/variants/:id` | — | `200` updated variant | |
| `GET` | `/admin/catalog/categories` | — | `200 { items: Category[] }` | |
| `POST` | `/admin/catalog/categories` | — | `201` created category | |
| `PATCH` | `/admin/catalog/categories/:id` | — | `200` updated category | |
| `GET` | `/admin/catalog/brands` | — | `200 { items: Brand[] }` | |
| `POST` | `/admin/catalog/brands` | — | `201` created brand | |
| `PATCH` | `/admin/catalog/brands/:id` | — | `200` updated brand | |
| `GET` | `/admin/catalog/warehouses` | — | `200 { items: Warehouse[] }` | |
| `GET` | `/admin/catalog/variants/:id/movements` | `limit?` (default 50) | `200` inventory movement ledger rows | |
| `POST` | `/admin/catalog/inventory/adjust` | `{ sku, deltaOnHand, reason }` (requireAdmin, CSRF) | `200` updated on-hand + ledger row | Writes `InventoryMovement` ledger row; auditable |

### Admin people (requireAdmin / requireSuperAdmin)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/admin/customers` | `q?`, `page?` | `200 { items, total, page, pageSize }` | ADMIN+ |
| `GET` | `/admin/customers/:id` | — | `200` customer detail | ADMIN+ |
| `PATCH` | `/admin/team/users/:id/status` | `{ suspended?, firstName?, lastName? }` | `200` updated user | ADMIN+ for customers/staff; SUPER_ADMIN for admins. Replaces the former `/admin/customers/:id` PATCH. |
| `GET` | `/admin/team/users` | `page?`, `pageSize?` | `200 { items, total, page, pageSize }` | ADMIN+ (list); role changes remain SUPER_ADMIN only |
| `POST` | `/admin/team/users/invite` | `{ email, firstName, lastName, password, role }` | `201` invited user | SUPER_ADMIN only |
| `POST` | `/admin/team/users/:id/role` | `{ role: Role }` | `200` role assigned | SUPER_ADMIN only |

### Admin reporting/settings (requireAdmin)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/admin/sales` | `q?`, `page?` | `200` sales/revenue/top products/low stock report | |
| `GET` | `/admin/settings` | — | `200 { storeName, taxRateBps, shippingStandardCents, shippingExpressCents, paymentProvider, stripeSecretKeyPresent }` | |
| `PATCH` | `/admin/settings` | — | `200` updated settings (requireAdmin, CSRF) | |

### Payments (public, no auth)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `POST` | `/payments/stripe/webhook` | Stripe signature-verified payload | `200` | Public endpoint; Stripe verifies signature; order status updates; webhooks must be configured in Stripe dashboard |

### Live events (requireStaff)

| Method | Path | Body | Success | Notes |
|---|---|---|---|---|
| `GET` | `/store/live-events/live` | — | SSE stream of live events | Auth + staff gate |
| `POST` | `/store/live-events` | Event payload | `200` | Auth + staff gate |

### Role coverage matrix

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

## 6. Known limitations (honest)

- **Simulated payments.** The default provider is simulated. A paid order does not
  mean money was collected. Configure `PAYMENT_PROVIDER=stripe` and
  `STRIPE_SECRET_KEY` for live payments.
- **Static shipping.** Two fixed rates (standard $5.00, express $15.00), not live
  carrier quotes. No labels or tracking are generated.
- **No background workers.** Email is best-effort and inline; if it fails the
  order still succeeds.
- **MFA enrollment has no dedicated storefront page.** The account page offers
  TOTP setup, activation and turn-off, but there is no self-service enrollment
  flow outside a signed-in session.
- **Tax calculation** is a single configurable US rate (`US_TAX_RATE_BPS`,
  default 7.25%). International orders are not taxed. This is not a tax engine.
- **Multi-tenancy** is not built — this is a single-retailer deployment.
- **Real email service** requires configuration. Without `SMTP_HOST` and
  `MAIL_FROM`, order confirmations and status changes are logged to the console.
- **Integration test suites require local services.** They refuse any
  non-loopback host or database not named `yourMate_test` (Redis must be DB 15),
  so they cannot touch Neon. `README.md`'s test section and `CLAUDE.md` give the
  exact Docker commands. Last verified run: 7 files, 55 tests, all passing.
- **Coupons are soft-deleted, not erased.** A deleted coupon is read-only and is
  purged automatically after six months; the purge runs when the coupon list is
  loaded, since this build has no scheduler.
- **Coupons created before the activity feature** show "(creator not recorded)" —
  `createdById` is null for them.
- **Storefront product images** lazy-load; grid renders without images initially;
  skeletons are shown while loading.
- **Cart/session state** does not persist across reloads (storefront only).

## 7. Commands summary

| Command | Where | What it does |
|---|---|---|
| `bun run dev` | `Backend/` or `Frontend/` | Start that dev server |
| `bun run build` | `Backend/` | Generate Prisma client, then bundle the API |
| `bun run build` | `Frontend/` | Production Next.js build |
| `bun run lint` | `Backend/` or `Frontend/` | Type-check (`tsc --noEmit`) |
| `bun run test` | either | Run unit tests (Vitest) |
| `bun run seed` | `Backend/` | Load sample catalog + users |
| `bunx prisma migrate deploy` | `Backend/` | Apply pending migrations |

## 8. Deployment (production)

- **Database**: Neon (hosted PostgreSQL). The backend uses `@neon/*` packages
  (`@neon/config`, `@neon/env`, `@neon/realtime`). No local Docker is needed in
  production.
- **Hosting**: Vercel. The backend is a serverless function; the frontend is a
  Next.js App Router site.
- **Environment variables**: set `BACKEND_URL` in the Vercel dashboard to the
  deployed backend origin (the `next.config.ts` rewrite defaults to
  `http://localhost:4000` in development; production must not reach localhost).
- **CORS & cookies**: in production, `CORS_ORIGIN` must be the Vercel domain;
  cookies should have `Secure` flag under HTTPS. The backend reads
  `CORS_ORIGIN` from env; set it accordingly.
- **Rate limiting**: `limitLogin` (5 per minute per IP) and
  `limitAdminWrite` (30 per minute per IP) fail open if Redis is unavailable.
- **No Docker** in production. The local compose file (`compose.dev.yml`) is for
  development only; rename `not.compose.dev.yml.saved` to `compose.dev.yml` for
  local dev.

## 9. Git commit & push policy

- Commits must attribute to the user's own git identity
  (Rasel SHikder / rasel.sikder777.rk@gmail.com).
- **No** `Co-Authored-By: Claude Code <noreply@anthropic.com>` trailer.
- The user makes the push; work should be visible in their GitHub activity graph.
- Do not add AI attribution in the commit message body or description.
- Push only to the branch currently checked out. Never push to `main` or
  `master`. Never force-push. Never use `--no-verify`.

## 10. Quick local dev checklist

- [ ] Rename `not.compose.dev.yml.saved` → `compose.dev.yml`; `docker compose up -d`
- [ ] `cd Backend && cp .env.example .env`; set all secrets to real values
- [ ] `bun install && bunx prisma generate && bunx prisma migrate deploy && bun run seed`
- [ ] `cd Frontend && bun install && bun run dev`
- [ ] Visit http://localhost:3000 and verify the storefront loads
- [ ] Use demo login buttons (Admin, Customer, Staff) to test role-gated pages
- [ ] Run `bun run lint` in both apps; fix any type errors
- [ ] Run `bun test` in both apps; fix any failing tests
