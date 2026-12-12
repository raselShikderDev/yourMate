# yourMate

yourMate is a single-retailer e-commerce platform with a customer-facing storefront and a role-based back-office admin area. A shopper browses products, fills a cart, checks out, and tracks orders. Staff process orders and support tickets. Admins manage the catalog, coupons, customers, reports, and store settings. Super Admins manage team members and roles.

The default payment provider is **simulated** (no real money moves); configure `PAYMENT_PROVIDER=stripe` and `STRIPE_SECRET_KEY` for real payments. Checkout is honest about this — a paid order does not mean money was collected unless Stripe is configured.

---

## What problem it solves

Most e-commerce starter kits stop at a storefront. yourMate is a complete, role-aware retail system in one place:

- A **real API** with a database, not a mock. Products, orders, inventory, coupons, and users are stored in PostgreSQL.
- **Four access tiers** so a seasonal support hire can ship orders without being able to delete products, change prices, or assign roles.
- **Auditable admin actions.** Every privileged change (role changes, inventory adjustments, settings edits) writes a row to an audit log.
- **Safe inventory.** Stock is reserved at checkout and only committed when an order is confirmed. Cancelling releases the reservation. Adjustments write a ledger so stock history is traceable.
- **Safe catalog deletes.** Products are archived, never hard-deleted, so past orders still reference valid products.

---

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) v1.1 or newer — the only JavaScript runtime used. Never npm.
- Docker (to run PostgreSQL and Redis), **or** a hosted Postgres/Redis you can point at.

### 1. Get the database and cache running

The Docker Compose file for local development is currently saved as
`not.compose.dev.yml.saved` (it is disabled). To use it, rename it first:

```bash
mv not.compose.dev.yml.saved compose.dev.yml
docker compose -f compose.dev.yml up -d
```

That starts PostgreSQL (user `yourMate`, db `yourMate_dev`) and Redis. If you already run Postgres/Redis another way, skip this and point the env at them instead.

### 2. Configure the backend

```bash
cd Backend
cp .env.example .env
```

Open `Backend/.env` and set these. Generate real secrets — never ship the example values.

| Variable | What it is |
|---|---|
| `NEON_DATABASE_URL` or `DATABASE_URL` | Postgres connection string (required) |
| `DATABASE_URL_UNPOOLED` | Direct (unpooled) URL for migrations and the seed |
| `REDIS_URL` | Redis connection string (required) |
| `JWT_SECRET` | Signs access tokens (min 32 chars) |
| `REFRESH_SECRET` | Signs refresh-token sessions (min 32 chars) |
| `CSRF_SECRET` | Signs CSRF tokens (min 32 chars) |
| `SEED_CUSTOMER_PASSWORD` | Password for the seeded customer (min 12 chars) |
| `SEED_STAFF_PASSWORD` | Password for the seeded staff user (min 12 chars) |
| `SUPER_ADMIN_EMAIL` | Email for the super-admin owner account (seeded once) |
| `SUPER_ADMIN_PASSWORD` | Password for the super-admin owner account (min 12 chars) |
| `PAYMENT_PROVIDER` | `simulated` (default) or `stripe` |
| `STRIPE_SECRET_KEY` | Required if `PAYMENT_PROVIDER=stripe` |
| `SMTP_HOST`, `MAIL_FROM` | Optional; enables real email, otherwise logs to console |

### 3. Install, migrate, seed, run

```bash
cd Backend
bun install
bunx prisma generate
bunx prisma migrate deploy     # apply migrations to your database
bun run seed                   # load sample catalog + users (optional)
bun run dev                    # API on http://localhost:4000
```

### 4. Run the frontend

```bash
cd Frontend
cp .env.example .env.local     # if it exists
bun install
bun run dev                    # app on http://localhost:3000
```

The frontend proxies `/api/v1/*` to `http://localhost:4000`, so the API must be running first. Open http://localhost:3000.

### Health checks

- `http://localhost:4000/api/v1/healthz` — is the API up?
- `http://localhost:4000/api/v1/readyz` — are the database and Redis reachable?

### Seeded Accounts

For development and testing, the seed creates the following sample accounts:
- **Customer**: `customer@yourMate.test`
- **Staff**: `staff@yourmate.test`
- **Admin**: `admin@yourmate.test` (created if `SEED_ADMIN_PASSWORD` is set)
- **Super Admin**: `superadmin@yourmate.test` (created if `SEED_SUPER_ADMIN_PASSWORD` is set)

**Important**: These are non-production accounts. In a real deployment, use proper user registration and admin invites. Passwords are configured via environment variables (`SEED_CUSTOMER_PASSWORD`, `SEED_STAFF_PASSWORD`, etc.).

---

## Commands

| Command | Where | What it does |
|---|---|---|
| `bun run dev` | `Backend/` or `Frontend/` | Start that dev server |
| `bun run build` | `Backend/` | Generate Prisma client, then bundle the API |
| `bun run build` | `Frontend/` | Production Next.js build |
| `bun run lint` | `Backend/` or `Frontend/` | Type-check (`tsc --noEmit`) |
| `bun run test` | either | Run unit tests (Vitest) |
| `bun run seed` | `Backend/` | Load sample catalog + users |
| `bunx prisma migrate deploy` | `Backend/` | Apply pending migrations |

---

## How it works

### The big picture

```
Browser
  │  same-origin /api/v1 requests (cookies flow automatically)
  ▼
Next.js frontend  ──proxy──►  Express API  ──►  PostgreSQL  +  Redis
  React 19, Redux                          Prisma ORM
```

The browser only ever talks to the frontend origin. Next.js rewrites `/api/v1/*`
to the backend, so auth cookies are first-party (no cross-site issues) and no
CORS is needed in development.

### Backend architecture

Express 5 running on Bun. Code lives in `Backend/src/`:

- `app.ts` — mounts middleware and every route group. This is where role gates are applied (see below).
- `server.ts` — HTTP listener with graceful shutdown on SIGTERM/SIGINT.
- `config/env.ts` — validates all environment variables with Zod at startup. The app refuses to boot if a required value is missing or a secret is too short.
- `middleware/` — `auth` (role gates), `csrf`, `rate-limit`, `validate` (Zod request validation), `error-handler`, `request-id`.
- `modules/<feature>/` — one folder per feature (auth, catalog, cart, checkout, coupons, tickets, orders, reviews, inventory, adminCatalog, adminPeople, adminReporting, payments, live-events). Each typically has `routes.ts` (HTTP), `service.ts` (business logic), `schemas.ts` (Zod input shapes), and sometimes `repository.ts` (queries).
- `lib/` — shared infrastructure: `prisma` (database client), `redis`, `payments/provider` (simulated or Stripe), `email/mailer` (SMTP or console), `errors` (RFC 9457 problem details), `logger` (Pino).

**Request flow for a typical admin write:**
1. The route group's role gate checks the user's role from their access-token cookie.
2. `validate(schema)` parses the request body/query with Zod. Invalid input returns a 422 problem response.
3. `requireCsrf` confirms the `X-CSRF-Token` header matches the CSRF cookie for unsafe methods.
4. The service runs the business logic, usually inside a Prisma transaction.
5. A privileged mutation writes an `AuditLog` row.
6. The handler returns JSON.

**Tokens and sessions:**
- **Access token** — a JWT in an HttpOnly cookie, valid 15 minutes. Carries the user id and role. The role gate reads it on every request.
- **Refresh token** — opaque, stored hashed in the `RefreshSession` table, valid 30 days, in an HttpOnly cookie scoped to `/api/v1/auth`. Rotated on every use. Reuse of a rotated token revokes the whole session family (detects token theft).
- **CSRF token** — a readable cookie. Unsafe requests must echo it in the `X-CSRF-Token` header; the server compares them.

**Data flow for checkout (the most involved path):**
1. Cart is validated and each line's stock is checked.
2. Stock is **reserved** (a `RESERVE` inventory movement + `reserved` counter) inside a transaction with row locks, so two buyers can't oversell the same unit.
3. Payment runs through the provider (simulated by default; Stripe if configured).
4. The order and its items are written. The result is idempotent — replaying the same checkout with the same idempotency key does not double-charge or double-order.

**Workers:** there are none. No cron jobs, queues, or background workers. Email is sent inline, best-effort; if it fails the order still succeeds. This is deliberate for a single-retailer build.

### Frontend architecture

Next.js App Router with React 19.

- `src/app/` — routes, grouped as `(shop)` (public storefront), `account/` (customer), and `admin/` (back office).
- `src/features/<name>/` — Redux slices + typed API callers per feature (auth, cart, catalog, checkout, orders, coupons, tickets, adminCatalog, adminPeople, reporting, live-events).
- `src/store/` — Redux Toolkit store.
- `src/lib/api/client.ts` — an Axios instance that auto-attaches the CSRF header, auto-refreshes an expired access token once, and normalizes errors.

**Role-based navigation:** the admin layout filters its nav links by the signed-in user's role. Staff see Orders and Tickets. Admins additionally see Products, Categories, Coupons, Customers, Reports, Settings, and Audit log. Super Admins also see Team. This is a convenience only — the backend re-checks the role on every request, so hiding a link is not a security boundary.

### Role and access model

Four tiers, each inheriting everything below it:

| Tier | Sees | Adds |
|---|---|---|
| **CUSTOMER** | Storefront + own account | Browse, buy, own orders, own tickets, reviews, MFA |
| **STAFF** | + Orders, Tickets | View/transition all orders, refunds, all tickets |
| **ADMIN** | + Products, Categories, Coupons, Customers, Reports, Settings, Audit log | Catalog CRUD, inventory, coupons, customer management, analytics, settings, audit log |
| **SUPER_ADMIN** | + Team | Invite staff/admins, assign roles |

Role escalation is Super-Admin-only, and the last active Super Admin cannot be demoted (prevents lockout).

A fuller breakdown, including a capability matrix and what is deliberately not built, is in [docs/ROLE-ACCESS-PLAN.md](docs/ROLE-ACCESS-PLAN.md). API reference is in [docs/API.md](docs/API.md).

---

## Tech stack

| Layer | Tools |
|---|---|
| Runtime | Bun |
| Backend | Express 5, Zod, Pino, cookie-parser, jose (JWT) |
| Database | PostgreSQL 16 via Prisma ORM |
| Cache / rate limiting | Redis |
| Payments | Stripe, or a built-in simulated provider |
| Email | Nodemailer (SMTP) or console logger |
| Frontend | Next.js (App Router), React 19, Redux Toolkit, Axios, Tailwind CSS, shadcn/ui, lucide-react |
| Testing | Vitest, Supertest |
| Hosting target | Vercel (no Docker in production) |

---

## Known limitations

- **Simulated payments.** The default provider is simulated. A paid order does not mean money was collected.
- **Static shipping.** Two fixed rates (standard $5.00, express $15.00), not live carrier quotes. No labels or tracking.
- **No background workers.** Email is best-effort and inline.
- **Storefront cart** does not persist across reloads.
- **Not built** (from the plan): customer PII erase, force global logout, full data export, terminal-order override, customer profile editing.
- **Integration tests** require `TEST_DATABASE_URL` (a disposable `_test` database) and `TEST_REDIS_URL`. The pre-existing integration suite currently fails at collection with a Vitest environment error that reproduces on committed code.

See [PROJECT.md](PROJECT.md) for the full status and remaining-work list.

---

## Architecture decisions

Significant design choices are recorded as ADRs in [docs/decisions/](docs/decisions/):

- [ADR-001 — Bun monorepo with two apps](docs/decisions/ADR-001-bun-monorepo.md)
- [ADR-002 — Enum-based roles instead of a permissions table](docs/decisions/ADR-002-enum-roles.md)
- [ADR-003 — Cookie sessions with CSRF](docs/decisions/ADR-003-cookie-sessions-csrf.md)
- [ADR-004 — Soft-delete the catalog, ledger the inventory](docs/decisions/ADR-004-soft-delete-catalog.md)
- [ADR-005 — Same-origin API proxy](docs/decisions/ADR-005-same-origin-proxy.md)
