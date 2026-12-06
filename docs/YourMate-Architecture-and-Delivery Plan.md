# YourMate — Full-Stack Architecture & Delivery Plan

## Bun + Next.js + Express + Redux Toolkit + Axios + Prisma + PostgreSQL + Redis

**Repository:** `yourCommerce/Backend` and `yourCommerce/Frontend`  
**Deployment model:** Long-running frontend, API, and worker services—not serverless functions  
**Working deadline:** Two days for a focused demonstration  
**Long-term direction:** A production-oriented, independently deployable frontend and modular backend

---

## Technology changes in this revision

This is the complete revised plan. The architecture, commerce workflows, deployment approach, and two-day priorities remain the same. The following technology choices have changed:

| Area | Final choice |
| --- | --- |
| Runtime, package manager, and workspace tooling | **Bun** |
| Frontend | **Next.js App Router + React + TypeScript** |
| Client-side state and asynchronous data flows | **Redux Toolkit + React Redux** |
| HTTP communication | **Axios** |
| Backend | **Express.js + TypeScript** |
| ORM and migrations | **Prisma ORM + Prisma Migrate** |
| Primary database | **PostgreSQL 16** |
| Cache and rate-limit infrastructure | **Redis** |
| Background jobs | **BullMQ + ioredis**, subject to an early Bun compatibility smoke test |

**State-management decision:** Start with Redux Toolkit slices and `createAsyncThunk` calling Axios. Do not introduce a second server-state library or RTK Query in this two-day build. RTK Query is part of the Redux ecosystem, but it is not required for your chosen setup.

**Compatibility rule:** Bun is the intended runtime, not just the installer. Pin and test a compatible combination of Bun, Next.js, Prisma, the PostgreSQL driver, and BullMQ before implementing features. Do not assume that installation success proves production runtime compatibility.

---

# 01. Executive recommendation

Build:

1. One **Next.js application** containing storefront, customer, and admin experiences.
2. One **Express modular monolith** containing all commerce business rules.
3. One **PostgreSQL database** as the authoritative source of business data.
4. **Redis** for selected public catalog caching, distributed limits, and background-job infrastructure.
5. A separate **worker process** built from the same Backend codebase.
6. A reverse proxy routing public traffic to the correct application.

Keep everything in one repository with two application directories:

```text
yourCommerce/
  Backend/
  Frontend/
```

Root-level configuration files are normal monorepo infrastructure; they are not additional applications.

### What this does not require

- Microservices.
- Kubernetes.
- A separate application for every portal.
- Serverless hosting.
- A second business API inside Next.js.
- Database access from the frontend.
- A complicated generic repository framework.

### Deadline reality

A two-day implementation can be a credible, deployed vertical slice with production-oriented boundaries. It cannot honestly be described as the entire original 12-week platform or as independently verified production readiness.

Security, availability, recoverability, accessibility, and scalability need testing and operational evidence—not only the right libraries.

### Confirm stack flexibility

This stack replaces the original brief’s Astro/Vite and FastAPI requirements. If those are mandatory assessment criteria, obtain approval for the substitution before building.

---

# 02. System architecture

A shared repository does not mean a shared runtime process. The frontend, API, and worker should start, stop, and deploy independently.

```mermaid
flowchart TD
  U["Browser"] --> P["Reverse Proxy"]
  P -->|"Pages and assets"| F["Next.js Frontend"]
  P -->|"/api requests"| A["Express Backend"]
  F -->|"Server-side reads"| A
  A --> D[("PostgreSQL")]
  A --> R[("Redis")]
  A --> C["ChatterMate API"]
  A --> O["Object Storage"]
  W["Background Worker"] --> R
  W --> D
  W --> E["Email Provider"]
```

## 2.1 Frontend responsibilities

Next.js owns:

- Public page rendering and SEO metadata.
- Storefront, customer, and admin layouts.
- Forms and client-side validation.
- Redux-driven interactive state.
- Axios requests to Express.
- Loading, empty, error, and success states.
- Accessible UI interactions.

Next.js does **not** own:

- Database connections.
- Authoritative prices or totals.
- Inventory mutation rules.
- Order state transitions.
- Password/session persistence.
- ChatterMate credentials.

## 2.2 Backend responsibilities

Express owns:

- Authentication and authorization.
- Input validation.
- Database transactions through Prisma.
- Inventory reservations and movements.
- Cart ownership and checkout.
- Order lifecycle rules.
- AI access and scoped grounding.
- Outbox events and background-job coordination.
- Audit history.

## 2.3 Data and infrastructure responsibilities

- **PostgreSQL:** durable business records and correctness constraints.
- **Redis:** short-lived cache, rate-limit counters, and queue infrastructure.
- **Object storage:** product images and other binary assets.
- **Worker:** notifications and asynchronous tasks.
- **Reverse proxy:** HTTPS termination and routing.

Do not duplicate commerce endpoints in Next.js route handlers. Server-rendered Next.js pages can call Express, but Express remains the single business API.

---

# 03. Final technology stack

Use supported, mutually compatible releases and commit the lockfile. Pin versions rather than using floating production dependencies.

| Layer | Choice | Purpose |
| --- | --- | --- |
| Language | TypeScript | Shared language and strict type checking |
| Runtime and package manager | Bun | Dependency installation, scripts, development, and intended production runtime |
| Workspace management | Bun workspaces | Two applications, one repository, one root lockfile |
| Frontend framework | Next.js App Router + React | SSR public pages and interactive portal experiences |
| Styling | Tailwind CSS | Consistent responsive styling |
| UI primitives | shadcn/ui + lucide-react | Accessible controls and consistent icons |
| Forms | React Hook Form + Zod | Form state and client validation |
| Application state | Redux Toolkit + React Redux | Cart/account/admin client state and async lifecycles |
| HTTP client | Axios | Browser and server-only HTTP clients with consistent error handling |
| API | Express.js + TypeScript | Versioned REST API and middleware |
| ORM | Prisma ORM | Typed database access and transaction orchestration |
| Migrations | Prisma Migrate | Versioned, reviewed SQL migrations |
| Database | PostgreSQL 16 | Durable relational data and concurrency protection |
| PostgreSQL connectivity | Prisma-supported PostgreSQL configuration | Use the driver/adapter setup required by the pinned Prisma version |
| Cache and limits | Redis + ioredis | Public catalog cache and distributed counters |
| Background jobs | BullMQ | Retryable tasks in a separate worker process |
| Password hashing | Bun.password with Argon2id | Password hashing without adding an unnecessary native addon |
| JWT | jose | Token signing and verification; smoke-test under the selected Bun version |
| API security | Helmet, Zod, CSRF/Origin checks | Headers, validation, and cookie-authenticated write protection |
| Logging | Pino | Structured, redacted application logs |
| Media | S3-compatible object storage | R2 or another compatible object store |
| Development email | Mailpit | Inspect development notifications without sending real mail |
| AI | Server-side ChatterMate adapter using Axios | One server-held key and a normalized provider contract |
| Tests | Vitest, Supertest, Playwright | Unit, API, database-backed, and browser tests |
| Deployment | Docker Compose + Caddy | Long-running services, routing, and HTTPS |
| CI/CD | GitHub Actions | Repeatable checks, image builds, and deployment gates |

## 3.1 Bun-specific compatibility checkpoint

Before feature development, verify:

1. Express starts under Bun and serves a route.
2. Next.js builds and starts under Bun.
3. Prisma generates its client and connects to PostgreSQL using the selected version’s supported configuration.
4. Prisma transactions and parameterized raw queries work.
5. `Bun.password` hashes and verifies an Argon2id password.
6. JWT signing/verification works with the selected library.
7. BullMQ can enqueue, process, retry, and shut down a job under Bun.
8. The test tools run in the chosen environment.

Bun aims for broad Node.js compatibility, but individual framework features and dependencies can have version-specific limitations. Record the versions actually tested.

If a critical dependency is incompatible, stop and explicitly resolve the version or dependency choice. Do not silently deploy a different runtime while documenting Bun.

---

# 04. Repository structure

Keep the folder names exactly as `Backend/` and `Frontend/`. Avoid trailing spaces and case inconsistencies in scripts or Docker paths.

```text
yourCommerce/
  package.json
  bun.lock
  tsconfig.base.json
  .gitignore
  .dockerignore
  .env.example
  compose.dev.yml
  compose.prod.yml
  Caddyfile
  CLAUDE.md
  README.md
  KNOWN_LIMITATIONS.md
  .github/
    workflows/
      ci.yml
      deploy.yml

  Backend/
    package.json
    tsconfig.json
    Dockerfile
    .env.example
    prisma/
      schema.prisma
      migrations/
      seed.ts
    src/
      app.ts
      server.ts
      worker.ts
      config/
        env.ts
      lib/
        prisma.ts
        redis.ts
        logger.ts
      middleware/
        authenticate.ts
        authorize.ts
        csrf.ts
        validate.ts
        rate-limit.ts
        error-handler.ts
        request-id.ts
      modules/
        auth/
        catalog/
        cart/
        inventory/
        orders/
        shipping/
        returns/
        support/
        admin/
        ai/
      jobs/
        queues.ts
        outbox-dispatcher.ts
        notification-worker.ts
      adapters/
        chattermate.ts
        email.ts
        storage.ts
      contracts/
      generated/
    openapi/
      openapi.json
    tests/
      unit/
      integration/

  Frontend/
    package.json
    tsconfig.json
    next.config.ts
    Dockerfile
    .env.example
    src/
      app/
        layout.tsx
        providers.tsx
        (store)/
          page.tsx
          products/
          cart/
          checkout/
        account/
          layout.tsx
          orders/
        admin/
          layout.tsx
          products/
          orders/
        login/
      components/
        ui/
        layout/
        assistant/
      features/
        auth/
        catalog/
        cart/
        orders/
        admin/
      store/
        make-store.ts
        hooks.ts
      lib/
        api/
          browser-client.ts
          errors.ts
        server/
          api-client.ts
      generated/
        api-types.ts
    tests/
      e2e/
```

### Structure notes

- `(store)` is a Next.js route group; it does not add a URL prefix.
- `account/` and `admin/` are real URL segments.
- Route grouping and layouts do not enforce backend authorization.
- Each backend module can contain `routes.ts`, `schemas.ts`, `service.ts`, and `repository.ts` when useful.
- Do not create empty implementations for every future module just to make the tree look complete.
- Root `package.json` declares Bun workspaces for `Backend` and `Frontend`.
- Do not add a pnpm workspace file. Bun uses the root workspace declaration.
- Commit the lockfile produced by the pinned Bun release; current Bun releases use `bun.lock`, while older projects may have a different lockfile format.

## 4.1 Workspace configuration

A minimal root declaration:

```json
{
  "name": "yourcommerce",
  "private": true,
  "workspaces": ["Backend", "Frontend"]
}
```

Add scripts for:

- Running frontend development.
- Running backend development.
- Running the worker.
- Type checking both applications.
- Running tests.
- Building frontend/backend artifacts.
- Generating API types.
- Running Prisma generation and migrations.

Pin Bun using the project’s documented version-management and container configuration. Use `bun install --frozen-lockfile` in CI after the lockfile is committed.

---

# 05. Frontend–API communication

## 5.1 Use one public origin initially

Recommended public routes:

| URL | Destination |
| --- | --- |
| `https://your-domain.com/` | Storefront |
| `https://your-domain.com/account` | Customer portal |
| `https://your-domain.com/admin` | Admin portal |
| `https://your-domain.com/api/v1/*` | Express API |

This intentionally replaces the original multi-subdomain topology. It reduces cookie and CORS complexity without removing portal separation.

Conceptual reverse-proxy routing:

```text
/api/*  → backend:4000, preserving the complete /api path
/*      → frontend:3000
```

Server-side Next.js requests use the private address:

```dotenv
API_INTERNAL_URL=http://backend:4000/api/v1
```

Browser requests use relative URLs:

```text
/api/v1/store/products
/api/v1/store/cart
/api/v1/account/orders
/api/v1/admin/orders
```

## 5.2 Axios browser client

Configure one browser client with:

- `baseURL: '/api/v1'`.
- Cookie credentials enabled.
- A finite timeout.
- CSRF headers for unsafe methods.
- Normalized API errors.
- Request cancellation support.
- Carefully bounded refresh behavior.

Do not:

- Read or write access tokens in localStorage.
- Attach secrets to browser requests.
- Automatically retry checkout with a fresh idempotency key.
- Retry every mutation indiscriminately.
- Create an infinite 401-refresh loop.

## 5.3 Axios server-only client

Use a separate Axios configuration for server-rendered Next.js reads.

- Keep the internal API URL in server-only code.
- Forward only the specific session and trace headers needed for that request.
- Never mutate a shared Axios instance’s default Cookie header per user; concurrent SSR requests could leak credentials between users.
- Do not use a global Redux store to hold server-rendered user data.
- Keep authenticated page/data responses out of public caches.

An upstream refresh response does not automatically set browser cookies. Perform refresh through a browser-visible API call rather than hiding it inside an ordinary server component.

## 5.4 Refresh coordination

Use a single-flight refresh mechanism:

1. An authenticated request receives an eligible 401.
2. One refresh request runs.
3. Other waiting requests await that result.
4. The original request retries at most once.
5. If refresh fails, clear authenticated Redux state and return to login.

Exclude login and refresh endpoints from recursive refresh interception. Coordinate rotation across concurrent requests; multiple browser tabs also need consideration before public launch.

## 5.5 CORS and local development

Production browser requests are same-origin. For local development, choose either:

- A local reverse proxy; or
- A development-only Next.js rewrite from `/api/*` to Express.

If directly calling another local origin, use an exact allowlist and credentials. Never combine credentialed requests with wildcard origins.

---

# 06. API contracts and error handling

Define backend request/response schemas with Zod and produce an OpenAPI contract using tooling compatible with the pinned Zod version.

Generate frontend TypeScript definitions into:

```text
Frontend/src/generated/api-types.ts
```

Do not import backend services, Prisma Client, or secret-bearing configuration into the frontend to share types.

### Contract rules

- Return explicit DTOs, not raw Prisma records.
- Never return password hashes, refresh-token hashes, or internal audit details.
- Use stable IDs and documented pagination.
- Use ISO 8601 UTC timestamps.
- Define the integer-cents serialization policy explicitly.
- Validate input at runtime even when TypeScript types exist.
- Regenerate contracts in CI and fail on unexpected drift.

### Error format

Use Problem Details with:

- `type`
- `title`
- `status`
- `detail`
- `code`
- `requestId`
- Optional field-level errors

### Status conventions

| Status | Meaning |
| --- | --- |
| 400/422 | Invalid request or field validation failure |
| 401 | Missing, expired, or invalid authentication |
| 403 | Authenticated but not permitted |
| 404 | Missing or inaccessible resource |
| 409 | Stock, idempotency, version, or lifecycle conflict |
| 429 | Rate limit or quota exceeded |
| 503 | Required dependency temporarily unavailable |

Keep frontend/backend contracts compatible during deployment rollouts.

---

# 07. Redux Toolkit architecture

Redux replaces the previous client data-management layer. Axios performs requests; Redux tracks state and asynchronous lifecycles.

## 7.1 Recommended slices

| Slice | State |
| --- | --- |
| Auth | Current public user profile, session-check status, login/logout status |
| Catalog | Interactive listing results, filters, pagination, request state |
| Cart | Server-confirmed cart, item mutation states, cart drawer state if useful |
| Orders | Customer order list/detail data and mutation status |
| Admin | Admin list/filter state and management request status |

Split large areas into smaller slices when needed. Do not put every page into one oversized slice.

## 7.2 Async request pattern

Use `createAsyncThunk` for:

- Login/session lookup.
- Interactive product searches.
- Cart loading and changes.
- Checkout submission.
- Customer order reads/cancellation.
- Admin reads and transitions.

Each thunk:

1. Calls a typed Axios function.
2. Passes its cancellation signal when appropriate.
3. Returns a stable DTO.
4. Converts errors to serializable rejected payloads.
5. Updates loading/success/error state through slice reducers.

Use `.unwrap()` where a component needs to react to success/failure, such as redirecting after checkout.

## 7.3 Avoid common Redux mistakes

- Do not store passwords, cookies, JWTs, Axios instances, AbortControllers, or raw Error objects in Redux.
- Do not store JavaScript BigInt values in standard Redux state; use the API’s serialization policy.
- Do not persist the entire store by default.
- Do not maintain a separate local cart that competes with the server cart.
- Keep form keystrokes inside React Hook Form unless another screen genuinely needs them.
- Ignore or cancel stale search responses so an older response cannot overwrite a newer query.

## 7.4 App Router integration

Create the Redux store through a factory and provide it from a client-side provider. Do not export one module-global store that can be shared across server requests.

Server-rendered public catalog reads can remain server-side Axios calls. Hydrate Redux with safe initial data only where an interactive client feature benefits from it. Avoid fetching the same initial data again immediately without reason.

## 7.5 Cache and invalidation responsibility

Redux Toolkit with thunks does not automatically reproduce query-library cache behavior.

Implement explicitly:

- Request status and cancellation.
- Filter-aware list keys if preserving multiple result sets.
- Refetch after relevant mutations.
- Clearing private slices on logout or identity change.
- Stale-data policy for order/admin screens.

After a successful cart mutation, apply the server-returned cart. After a staff order transition, refresh or update affected order detail, list, and KPI state.

Checkout must never be optimistically marked successful.

---

# 08. Two-day scope versus the full platform

| Area | Must work in two days | Follow-up work |
| --- | --- | --- |
| Storefront | Catalog, search/category filter, product detail, variants, cart, checkout | Advanced facets, wishlist, reviews/Q&A, CMS, richer SEO |
| Customer | Seeded-user login, own orders, order timeline, eligible cancellation | Registration/verification, recovery, address book, return wizard, tickets, privacy tools |
| Admin | Staff login, real dashboard, product list/basic edits, order queue/transitions | Full roles, imports, warehouses, shipments, returns, moderation, reports |
| Inventory | One active warehouse, reservation/commit/release, ledger | Allocation, transfers, partial shipment logic, expiry/reconciliation |
| AI | Shared component and narrow use case per surface if API access is ready | Vector retrieval, action proposals, full evaluations, prompt management, handoff |
| Operations | Docker deployment, HTTPS, migrations, persistence, logs, health checks | PITR, HA, recovery drills, load evidence, full observability/security review |

### Exclusions remain unchanged

- No real payment gateway or card collection.
- No taxes, coupons, or discounts.
- No marketplace sellers or multi-tenancy.
- No international shipping or non-USD pricing.

Clearly label simulated payments and tracking. Do not display nonfunctional controls that imply future features are already implemented.

---

# 09. Backend modules and service boundaries

Use:

```text
Routes → Validation/Auth Middleware → Services → Repositories/Prisma
```

### Routes

- Parse HTTP inputs.
- Apply middleware.
- Call services.
- Format HTTP responses.

### Services

- Own business rules and transaction boundaries.
- Enforce allowed transitions.
- Calculate authoritative totals.
- Coordinate inventory and order updates.
- Create outbox/audit records.

### Repositories

- Encapsulate useful domain queries.
- Accept a transaction-scoped Prisma client when called inside a transaction.
- Do not independently commit a second transaction for part of checkout.

### Core modules

- **Auth:** sessions, passwords, customer/staff identity boundaries.
- **Catalog:** published products, search, variants, images, staff edits.
- **Cart:** guest/customer ownership and merge policy.
- **Inventory:** availability, reservations, commits, releases, movements.
- **Orders:** checkout, snapshots, idempotency, lifecycle, history.
- **Admin:** permission-protected management and reporting.
- **AI:** context retrieval, provider access, quotas, conversation ownership.
- **Jobs:** outbox delivery and worker processors.

Next.js must not connect directly to PostgreSQL or bypass these services.

---

# 10. Prisma and PostgreSQL design

## 10.1 Prisma configuration

Use:

- `prisma/schema.prisma` for models and relationships.
- Committed SQL migrations under `prisma/migrations/`.
- One reusable Prisma client per API process, not one client per request.
- A separate appropriately sized client/pool for the worker process.
- The PostgreSQL adapter/driver setup required by the pinned Prisma version.

Prisma’s client generation, configuration, adapters, and pool ownership differ between major releases. Follow the chosen version’s generated setup and verify it under Bun rather than copying assumptions from a different major version.

## 10.2 Migration commands

Typical project commands, verified against the pinned tooling:

```bash
# Run from Backend/
bunx --bun prisma generate
bunx --bun prisma migrate dev --name initial
bunx --bun prisma migrate deploy
```

- Use `migrate dev` for development only.
- Use `migrate deploy` in the deployment release step.
- Do not use `db push` as the production migration strategy.
- Review generated SQL before deployment.
- Use custom migration SQL for PostgreSQL features not fully represented in the Prisma schema.
- Do not run migrations independently from every API replica.

If the Prisma CLI requires a different supported invocation for the selected version, document the tested command rather than assuming every subprocess honors the same runtime selection.

## 10.3 Initial tables

### Identity

- users
- auth_sessions

Use a small permission map in code initially; move to role/permission tables when implementing full staff management.

### Catalog

- categories
- products
- product_variants
- product_images

### Inventory

- warehouses
- inventory_levels
- inventory_reservations
- inventory_movements

### Cart

- carts
- cart_items

### Orders

- orders
- order_items
- order_status_history
- payment_records

### Reliability

- idempotency_keys
- outbox_events
- audit_logs

### AI, if conversation persistence is included

- ai_conversations
- ai_messages
- ai_usage

Create complete tables needed by the working workflow rather than dozens of unused placeholders.

## 10.4 Why reservations need their own table

An aggregate `reserved` quantity is not enough to explain which order owns stock.

A reservation record should track:

- Order and order-item reference.
- Variant and warehouse.
- Quantity.
- State: reserved, committed, released, or expired.
- Optional expiry timestamp.
- Creation/update timestamps.

Database constraints and service rules must prevent a reservation from being committed or released twice.

## 10.5 Constraints and indexes

Require:

- Unique email, slug, SKU, and order number.
- Positive quantities.
- Non-negative stock and money values.
- Reserved quantity no greater than on-hand stock.
- Unique cart/variant pair.
- Unique variant/warehouse inventory row.
- Foreign keys for business relationships.
- Valid status values through database checks where appropriate.
- Indexes for product category/status, order customer/date, order status/date, reservation lookup, and pending outbox events.

Use custom SQL migrations for checks or partial indexes not directly expressible in the chosen Prisma version. Keep those migrations reviewed and covered by integration tests.

## 10.6 Money serialization

Keep monetary values as integer cents.

Prisma maps PostgreSQL `bigint` to JavaScript BigInt, which is not directly JSON-serializable and should not be placed in normal Redux state.

Choose and document one policy:

- **Two-day recommendation:** retain BigInt internally where appropriate; convert to JSON numbers only after verifying safe-integer bounds for inputs, calculations, and outputs.
- **Larger-value support:** return decimal strings and use BigInt-aware arithmetic and formatting.

Never silently coerce oversized integers or use floating-point dollar arithmetic for authoritative totals.

## 10.7 Snapshots, time, and search

- Store timestamps in UTC using PostgreSQL timezone-aware columns.
- Preserve order item names, SKUs, variant labels, and prices.
- Preserve the shipping address on the order.
- Add version fields where concurrent staff edits need lost-update detection.
- Start with PostgreSQL search; add full-text/trigram search through migrations as needed.
- Defer pgvector until the embedding provider and dimensions are verified.
- Production seeds contain reference data only; demo seed execution must be blocked in production.

## 10.8 Connection budget

Budget database connections across all API replicas, worker processes, and migration jobs. Pool configuration depends on the Prisma engine/adapter chosen.

Start conservatively, monitor usage, and add PgBouncer only when justified and compatible with the selected driver configuration.

---

# 11. Checkout and inventory correctness

The rule is:

> Checkout reserves stock. Processing commits stock. Eligible cancellation releases stock.

Do not deduct stock at checkout and deduct it again during processing.

## 11.1 Checkout transaction

1. Browser submits cart/shipping details and an `Idempotency-Key`.
2. Express authenticates the customer and validates input.
3. Start a Prisma interactive transaction.
4. Claim an idempotency record scoped to the actor and operation; retain a request hash.
5. Load authoritative cart contents and prices.
6. Lock relevant inventory rows in a consistent order.
7. Validate product availability and stock.
8. Increase reserved stock and insert reservation records.
9. Create order snapshots, items, history, and simulated payment record.
10. Insert the `order.placed` outbox event.
11. Clear/convert the cart and store the idempotent response.
12. Commit the transaction.
13. Trigger cache invalidation after commit; outbox processing provides durable follow-up.

Do not make ChatterMate, email, storage, or other network calls while holding inventory locks.

## 11.2 Row locking with Prisma

Prisma’s ordinary read operations do not automatically create the required inventory row locks.

Use parameterized PostgreSQL queries through the transaction-scoped Prisma client when `SELECT ... FOR UPDATE` is needed.

Rules:

- Use Prisma’s safe tagged/raw parameterization APIs.
- Never concatenate user input into SQL.
- Keep all dependent reads/writes on the same transaction client.
- Lock rows in deterministic order.
- Apply bounded transaction/lock timeouts.
- Handle deadlocks or serialization failures through carefully bounded whole-transaction retries.

Do not use Redis locks instead of PostgreSQL transaction protection for stock correctness.

## 11.3 Idempotency races

The database must enforce a unique scope/key pair.

Expected behavior:

- Same key + same request: return the original successful result.
- Same key + different request: reject with a conflict.
- Concurrent submissions: create only one order.

Design the claim step to handle concurrency safely. PostgreSQL can abort a transaction after a uniqueness error, so do not simply catch a Prisma uniqueness exception inside the same transaction and continue querying as if nothing happened.

Use a deliberate conflict-safe claim/read approach or roll back and handle the existing record outside the failed transaction.

## 11.4 Inventory transitions

| Event | On-hand | Reserved | Reservation state |
| --- | --- | --- | --- |
| Checkout | Unchanged | Increases | Reserved |
| Eligible cancellation | Unchanged | Decreases | Released |
| Move to processing | Decreases | Decreases | Committed |
| Inspected return accepted for restock | Increases | Unchanged | Separate return movement |

Lock the order and relevant reservation/inventory records for conflicting transitions.

Every transition writes history. Inventory changes write movements. Staff changes write audit records. Invalid transitions return 409.

## 11.5 Reservation expiry

For the two-day demonstration, prefer auto-paid simulation and explicit transitions.

Before public launch:

- Define unpaid/pending reservation expiry rules.
- Add an idempotent expiry job.
- Reconcile stale reservations from PostgreSQL records.
- Ensure expired reservations and orders transition consistently.

A Redis TTL must not independently release inventory.

## 11.6 Required acceptance tests

- Two buyers attempt the final unit: exactly one succeeds.
- Repeated checkout with the same key creates one order.
- Cancellation releases stock once.
- Processing deducts stock once.
- A processing/cancellation race cannot corrupt balances.
- A failed checkout rolls back all partial changes.

---

# 12. Authentication, JWT, and authorization

## 12.1 Passwords and sessions

- Hash passwords with Argon2id using Bun’s password API.
- Verify stored hashes using `Bun.password.verify`.
- Benchmark hashing parameters on the deployment environment.
- Never log passwords or hashes.
- Use short-lived JWT access tokens, for example 15 minutes.
- Store access tokens in HttpOnly cookies, not localStorage or Redux.
- Use random opaque refresh tokens and store only hashes in PostgreSQL.
- Rotate refresh tokens and detect reuse.

## 12.2 JWT validation

Verify:

- Allowed signing algorithm.
- Issuer.
- Audience.
- Expiry.
- Subject.
- Customer/staff realm.
- Session identifier.

A valid signature alone is insufficient authorization.

## 12.3 Cookie and CSRF policy

Production cookies:

- Secure.
- HttpOnly for session credentials.
- SameSite=Lax unless a justified alternative is required.
- Host-only for the recommended single-origin topology.

Use distinct customer and staff cookie names/audiences so staff and customer identities do not accidentally replace each other.

Cookie-authenticated writes require CSRF protection plus strict Origin validation. Protect login/refresh flows appropriately as well. SameSite alone is not the entire strategy.

## 12.4 Authorization

Initial roles:

- Customer.
- Admin.
- Optional support role if time permits.

Permissions can include:

- `products:write`
- `orders:read`
- `orders:transition`
- `reports:read`

Every customer query is scoped by the authenticated customer ID. Staff routes require staff realm and the appropriate permission.

Frontend hidden buttons and route layouts are not security boundaries.

## 12.5 Revocation and logout

Logout revokes the refresh session and clears private Redux state.

Sensitive operations should check current user/session status so suspended users or revoked sessions are rejected immediately. Document any remaining access-token revocation window.

## 12.6 Staff MFA

The full brief requires staff MFA. If it cannot be implemented in the two-day slice:

- Mark it incomplete.
- Keep the demonstration restricted behind VPN or identity-aware access.
- Do not claim the original production security baseline has been met.

External access restrictions do not replace application authorization.

---

# 13. Redis caching and failure behavior

## 13.1 Catalog cache

Use cache-aside reads for:

- Published product detail.
- Categories.
- Selected popular listing queries.

Normalize filter/page keys and use short TTLs with small expiry jitter.

Redis unavailable: fall back to bounded PostgreSQL reads. Do not let cache failure silently create unlimited database load.

## 13.2 Cache invalidation

- Invalidate after database commit.
- Use namespace versions or another deliberate key strategy for listings.
- Expire old namespaces naturally.
- Keep outbox-backed invalidation for durable follow-up.

Cache reads are not transactionally consistent. A concurrent read/write can briefly repopulate stale data. Short TTLs and version-aware invalidation reduce risk, but checkout must always read current authoritative data.

Never treat cached stock badges as a guaranteed reservation.

## 13.3 Rate limits and AI quotas

Use atomic Redis-backed counters for:

- Login abuse controls.
- Checkout limits.
- Per-surface AI limits.
- Per-user and global AI budgets.

For abuse-sensitive endpoints, choose a restrictive fallback or temporary 503 when limits cannot be enforced. Do not silently permit unlimited AI traffic.

Maintain durable AI usage accounting in PostgreSQL.

## 13.4 BullMQ Redis versus cache Redis

Queue Redis needs a no-eviction policy. An ordinary cache may benefit from eviction.

For a small demonstration, one adequately sized no-eviction Redis instance can be acceptable if cache-write failures are handled gracefully.

Before heavier production use, separate:

- Evictable cache Redis.
- No-eviction queue/rate-limit Redis.

Separate Redis database numbers do not isolate memory policy or failure domains.

## 13.5 Do not double-cache accidentally

Initially, use Redis as the explicit API catalog cache. Do not also enable long-lived Next.js caching without designing invalidation across both layers.

Account/admin responses must not enter shared public caches. Redux’s client state is not a substitute for HTTP cache-control or backend authorization.

---

# 14. Background jobs and transactional outbox

The worker runs as a separate Bun process from the Backend codebase.

### Workflow

1. A business transaction inserts an outbox event with its database changes.
2. A dispatcher claims committed events.
3. It enqueues a BullMQ job with a stable identity.
4. A worker executes the task.
5. Success/failure is recorded.
6. Failed tasks retry with backoff and bounded attempts.

### Delivery semantics

Assume **at-least-once**, not exactly-once, delivery.

- Stable queue job IDs help but are not sufficient forever.
- Record processed business actions durably where needed.
- Use provider idempotency if available.
- A crash after sending email but before recording success can otherwise cause duplicate delivery.

If Redis is down, orders still commit and the PostgreSQL outbox waits for recovery.

Use one dispatcher initially, or implement database-backed claiming before running multiple dispatchers.

### Initial jobs

- Order confirmation email.
- Cache invalidation follow-up.

Later:

- Reservation expiry.
- Simulated tracking updates.
- Reports/exports.
- AI embeddings.

---

# 15. API surface for the first delivery

Business routes are prefixed with `/api/v1`.

| Group | Initial routes | Rules |
| --- | --- | --- |
| Auth | `POST /auth/login`, `/auth/staff/login`, `/auth/refresh`, `/auth/logout`; `GET /auth/me` | Realm-aware sessions; seeded users first |
| Catalog | `GET /store/categories`, `/store/products`, `/store/products/:slug` | Published catalog only; validated filters |
| Cart | `GET /store/cart`; `POST /store/cart/items`; `PATCH/DELETE /store/cart/items/:id` | Guest/customer ownership |
| Checkout | `POST /store/checkout` | Customer required initially; idempotency and transaction |
| Customer orders | `GET /account/orders`, `/account/orders/:id`; `POST /account/orders/:id/cancel` | Customer realm and ownership |
| Admin dashboard | `GET /admin/dashboard` | Permission checked; database-derived values |
| Admin products | `GET /admin/products`; `PATCH /admin/products/:id` | Staff permissions and audit |
| Admin orders | `GET /admin/orders`, `/admin/orders/:id`; `PATCH /admin/orders/:id/status` | State-machine validation |
| AI | `POST /ai/storefront/chat`, `/ai/account/chat`, `/ai/admin/chat` | Surface-aware authorization and quotas |

Operational endpoints can remain outside the business prefix:

- `/healthz`
- `/readyz`
- Optional `/version`

Return only minimal operational information. Keep detailed dependency diagnostics private.

Guest tracking, full returns, shipping management, support tickets, and exports remain follow-up scope unless the core workflow is already finished.

---

# 16. Frontend portal design

## 16.1 Storefront

Initial pages:

- Home/catalog entry.
- Product listing.
- Product detail and variant selection.
- Cart.
- Checkout.
- Order confirmation.

Mobile-first; visible stock feedback; real API-backed controls.

## 16.2 Customer portal

Initial pages:

- Login.
- Order list.
- Order detail and timeline.
- Eligible cancellation.

## 16.3 Admin portal

Initial pages:

- Staff login.
- Dashboard with real KPIs.
- Product list/basic editing.
- Order queue.
- Order detail and allowed transitions.

## 16.4 UI rules

- One neutral palette and one accent.
- Consistent status badges across portals.
- Loading skeletons rather than blank pages.
- Empty states with one useful next action.
- Inline validation.
- Clear 403, expired-session, stock-conflict, and API-error states.
- Keyboard operation, labelled controls, visible focus, and appropriate announcements.

Preserve checkout form values after recoverable errors.

Do not create a large sidebar of unfinished destinations.

---

# 17. ChatterMate integration

Keep provider integration in:

```text
Backend/src/adapters/chattermate.ts
```

Use a dedicated server-only Axios client, separate from browser/API clients.

## 17.1 Verify before implementation

Confirm actual account access and documented:

- Base URL and endpoint.
- Authentication headers.
- Request/response format.
- Usage fields.
- Timeout/rate-limit behavior.
- Streaming/tool capabilities, if any.
- Test/mock behavior, if provided.

Do not invent any of these.

## 17.2 Normalize the provider contract

Your backend returns a stable shape containing:

- Answer text.
- Optional product cards using real database IDs/prices.
- Optional usage metadata when actually available.
- Explicit unavailable/demo indicators when applicable.

## 17.3 Two-day use cases

| Surface | Narrow useful feature |
| --- | --- |
| Storefront | Product discovery from database-grounded context |
| Customer | Explain that customer’s own order status |
| Admin | Draft product copy without publishing it automatically |

Start with deterministic SQL search/filters for grounding. Do not add embeddings just to make the architecture look advanced.

## 17.4 Guardrails

- One shared key, stored server-side only.
- Per-surface authorization and quotas.
- Customer context scoped by authenticated customer ID.
- Admin context scoped by permissions.
- Provider timeout and bounded failure policy.
- No arbitrary SQL.
- No direct AI writes to orders, products, or inventory.
- No automatic publishing of generated copy.
- Minimize PII in provider requests and logs.
- Treat retrieved content and user messages as untrusted input.

Future action cards must call the same normal business endpoints with user confirmation and full validation.

If credentials are unavailable, show an explicitly labelled disabled or demo mode. Do not present canned content as live AI.

---

# 18. Non-serverless deployment

## 18.1 First deployment

Run these long-lived services with Docker Compose:

| Service | Purpose |
| --- | --- |
| Proxy | Caddy HTTPS and routing |
| Frontend | Next.js server under the tested Bun runtime |
| Backend | Express API under Bun |
| Worker | BullMQ/outbox processing under Bun |
| PostgreSQL | Durable data |
| Redis | Cache/limits/queue infrastructure |

Use external object storage for media.

One VPS is a practical demonstration or small initial deployment. It is not high availability; the host is a shared failure point.

## 18.2 Container rules

- Pin the Bun container image version rather than using a floating production tag.
- Use multi-stage builds and non-root execution where supported.
- Run TypeScript checks separately; Bun’s ability to run TypeScript is not a type check.
- Package Prisma’s generated client and required adapter/runtime files.
- Generate Prisma Client during the build using the tested setup.
- Run Next.js production builds—not the development server.
- Package Next.js standalone output with its required static/public assets and monorepo tracing configuration.
- Smoke-test standalone startup under Bun; do not assume every Next.js feature works automatically.
- Store persistent database/Redis files in volumes.
- Keep uploads out of application container filesystems.
- Expose only the proxy publicly.

## 18.3 Runtime commands

Illustrative commands to verify for the pinned versions:

```bash
# Backend development
bun --watch src/server.ts

# Backend production
bun src/server.ts

# Worker
bun src/worker.ts

# Frontend development/build
bun --bun next dev
bun --bun next build

# A packaged Next.js standalone entry can be launched under Bun
# after verifying its generated location and required files.
bun server.js
```

Running source TypeScript with Bun is acceptable when the container includes only the required runtime application files and dependencies. A compiled/bundled backend is optional; it does not remove the need for type checks and runtime tests.

## 18.4 Networking and shutdown

- Do not expose PostgreSQL or Redis publicly.
- Keep internal API addresses private.
- Configure bounded body sizes and request timeouts.
- Trust only the actual proxy topology.
- On shutdown, stop accepting traffic, finish bounded in-flight work, stop workers safely, and close database/Redis connections.
- Readiness controls routing; liveness should not cause restart storms during a short dependency outage.

## 18.5 Cloudflare

Cloudflare can still provide DNS/CDN/WAF in front of the VPS. The frontend does not need to run on Cloudflare Pages.

Cache only suitable public content/assets. Bypass private pages and authenticated API responses.

Proxying alone does not guarantee origin isolation; use firewall restrictions or a tunnel if origin hiding is required.

## 18.6 Growth path

1. Move PostgreSQL to a managed service with tested backups/PITR.
2. Separate cache and queue Redis.
3. Run multiple stateless Express replicas behind the proxy/load balancer.
4. Scale worker replicas independently with safe claiming/idempotency.
5. Scale Next.js replicas when justified; coordinate builds and shared cache invalidation if using persistent framework caching.
6. Add capacity based on measurements.

No sticky sessions are required for ordinary HTTP flows when session state, carts, jobs, and orders are outside process memory.

---

# 19. Configuration, CI/CD, and operations

## 19.1 Backend environment groups

```dotenv
NODE_ENV=production
PORT=4000
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
APP_ORIGIN=https://your-domain.com
JWT_ISSUER=yourcommerce
JWT_SIGNING_KEY=...
COOKIE_SECURE=true
SIMULATED_PAYMENT_MODE=auto_paid
AI_ENABLED=false
CHATTERMATE_API_KEY=...
LOG_LEVEL=info
```

## 19.2 Frontend environment

```dotenv
# Server-only internal address
API_INTERNAL_URL=http://backend:4000/api/v1

# Browser requests use relative /api/v1.
# No server secret belongs in NEXT_PUBLIC_*.
```

Validate required configuration on startup. Keep secrets out of Git, images, build logs, Redux, and public environment variables.

## 19.3 CI pipeline

1. Install the pinned Bun version.
2. Install with the committed lockfile.
3. Generate Prisma Client.
4. Run lint and TypeScript checks.
5. Start PostgreSQL/Redis test services.
6. Apply test migrations.
7. Run unit/integration tests.
8. Regenerate/check API contract and frontend types.
9. Build Next.js and backend artifacts as applicable.
10. Run critical browser tests.
11. Build images tagged by commit SHA.

A test tool may have its own supported runner requirements. Document the actual CI execution environment rather than claiming Bun executes every third-party tool natively.

## 19.4 Release process

1. Deploy to staging.
2. Run compatible migrations as a release job.
3. Seed demo data in staging only.
4. Run smoke tests.
5. Obtain production approval when applicable.
6. Deploy matching frontend/API images.
7. Verify readiness and the golden workflow.

Rollback usually means returning to previous application images. Do not assume destructive schema migrations are safely reversible. Prefer expand/contract changes and forward fixes.

## 19.5 Logging and monitoring

Record:

- Request ID.
- Route/method/status.
- Duration.
- Sanitized actor identifier.
- Job ID and event type.
- Dependency failures.

Redact:

- Passwords and hashes.
- Cookies and authorization headers.
- Refresh tokens.
- ChatterMate keys.
- Sensitive customer payloads.

Monitor error rates, latency, database pool usage, Redis failures, queue age/failures, AI availability, and backups.

## 19.6 Backups and recovery

- Back up PostgreSQL off-host.
- Test a restore into a separate environment.
- Document the observed recovery process.
- Keep runbooks for deployment, rollback, migration failure, Redis outage, stuck outbox events, AI outage, and database restore.

Daily dumps alone cannot satisfy the original 15-minute RPO target. WAL/PITR coverage and tested operational procedures are needed before making that claim.

---

# 20. Testing strategy

| Test | Expected evidence | Priority |
| --- | --- | --- |
| Final-unit race | Two real database transactions; one succeeds and one conflicts | Mandatory |
| Checkout idempotency | Duplicate submissions create one order | Mandatory |
| Ownership | Customer A cannot read/cancel customer B’s order | Mandatory |
| Realm boundaries | Customer cannot use staff routes; staff cannot act through customer realm routes | Mandatory |
| Inventory transitions | Cancel releases once; processing commits once; conflicts cannot double-deduct | Mandatory |
| Authentication | Login, refresh, logout, expiry, CSRF rejection | Mandatory smoke coverage |
| Server-owned totals | Client price/quantity manipulation is rejected or recalculated | Mandatory |
| Golden browser journey | Browse → cart → checkout → customer order → staff transition | Mandatory |
| Redis outage | Catalog fallback works; outbox persists until recovery | At least manual verification |
| AI failure | Timeout/unavailability does not break shopping | At least manual verification |
| Deployment persistence | Restart preserves orders and stock | Mandatory smoke coverage |
| Recovery/load/accessibility | Tested restore and measured behavior in intended deployment | Before production-readiness claims |

Use real PostgreSQL for locking and transactional tests. SQLite or mocked repositories cannot validate PostgreSQL concurrency behavior.

Do not claim the original performance or availability targets have been achieved until measured.

---

# 21. Two-day delivery sequence

**Assumption:** One JavaScript/TypeScript developer using Claude Code, approximately 20 focused working hours total, with a deployment environment available.

This is a timebox, not a guarantee. Preserve testing and deployment time by cutting features.

| Block | Work | Exit checkpoint |
| --- | --- | --- |
| Day 1, hours 0–2 | Bun workspace, Next/Express, PostgreSQL/Redis, Prisma generation/migration, proxy, early deployment, compatibility spike | Frontend → API → PostgreSQL works; services restart cleanly |
| Day 1, hours 2–4 | Seeded customer/admin login, realm middleware, contract generation, catalog reads | Both logins work; customer-to-admin access denied |
| Day 1, hours 4–6 | Storefront, variants, Redux/Axios flows, persisted cart, initial Redis catalog cache | Real products/cart survive refresh |
| Day 1, hours 6–10 | Checkout transaction, reservations, snapshots, idempotency, customer orders, critical tests | Exactly-once order creation behavior; final-unit race passes |
| Day 2, hours 0–3 | Admin order queue, transitions, cancellation, basic product edits, real KPIs | Staff action appears in customer timeline; ledger balances |
| Day 2, hours 3–5 | Thin outbox/worker path and narrow AI integration if verified credentials exist | Notification path works; AI is live/scoped or clearly disabled/demo-labelled |
| Day 2, hours 5–7 | Responsive states, Redux reset/refetch behavior, auth edge checks, regression tests | Golden flow passes; private data boundaries hold |
| Day 2, hours 7–10 | Deployment verification, clean migrations/seeding, persistence checks, documentation, demo rehearsal | Stable demo URL, reproducible setup, test evidence, limitations |

## Stop-loss rules

- If Bun/Next/Prisma compatibility is unresolved early, resolve that before building features.
- If checkout is unfinished at the end of Day 1, drop advanced AI, charts, uploads, registration, and nonessential editing.
- If AI access is unverified after a short spike, stop provider experimentation and document the dependency.
- Never cut authorization, stock protection, idempotency, or deployment checks to add decorative screens.

## Seed strategy

Start with a small coherent dataset; expand to 1,000 products if required after the workflow works.

- Keep seed generation deterministic.
- Use legal state combinations.
- Use development-only accounts/passwords.
- Keep all test credentials out of production.
- Do not force 100 records into roles, settings, or reference entities where it makes no sense.

---

# 22. Claude Code operating rules

Use small vertical slices. Avoid a single request to build the entire original platform.

After every slice:

1. Inspect the diff.
2. Run relevant checks.
3. Try the actual workflow.
4. Record what passed and what was not run.
5. Commit a known-working checkpoint.

Use one main coding session initially. Parallel agents help only when they work on separate areas under an agreed contract.

## 22.1 Copy into CLAUDE.md

```markdown
# Project rules

Project: yourCommerce
Application folders: Backend/ and Frontend/.

## Stack
- Bun is the package manager, workspace tooling, and intended runtime.
- Backend: Express + TypeScript + Prisma + PostgreSQL.
- Frontend: Next.js App Router + React + TypeScript.
- State: Redux Toolkit + React Redux.
- HTTP: Axios.
- Infrastructure: Redis, BullMQ, Docker Compose, same-origin /api/v1.

## Boundaries
- Express owns all business rules and database access.
- Next.js must not implement a competing commerce API.
- No Prisma Client or database secrets in Frontend.
- Use separate Axios clients for browser and server-only requests.
- Never mutate shared SSR Axios auth headers per user.
- Create Redux stores safely for App Router; no global cross-request store.

## Security and correctness
- No JWTs/passwords/cookies in localStorage or Redux.
- Enforce customer ownership and staff permissions in Express.
- Protect cookie writes with CSRF/Origin checks.
- Checkout reserves; processing commits; cancellation releases.
- PostgreSQL owns prices, totals, stock, orders, and idempotency.
- Use safe parameterized Prisma raw queries for required row locking.
- Handle BigInt serialization explicitly.
- AI never mutates commerce state directly.

## Delivery discipline
- Do not change stack or add a second ORM/state-data library.
- Verify Bun compatibility early with pinned dependency versions.
- No invented provider APIs, mock-as-live AI, or unexecuted test claims.
- After each slice report changed files, executed commands, results,
  unexecuted checks, and remaining limitations.
- Stop before destructive migrations or unrelated rewrites.
```

## 22.2 Prompt 1 — Foundation and compatibility

> Inspect the repository first. Set up a Bun workspace with only Backend and Frontend application folders. Scaffold Express TypeScript and self-hosted Next.js App Router. Add PostgreSQL and Redis through Docker Compose, validated configuration, Pino logs, separate app/server entry points, and same-origin /api/v1 routing. Set up Prisma Client generation, reviewed migrations, and an API contract pipeline. Verify Next.js build/start, Prisma connectivity and transactions, Bun password hashing, JWT verification, and a BullMQ enqueue/process cycle under the pinned Bun version. Add a minimal frontend-to-API-to-database check. Run available builds/typechecks and report actual outcomes. Do not start commerce features yet.

## 22.3 Prompt 2 — Auth, schema, and catalog

> Implement the minimum users, sessions, categories, products, variants, warehouses, and inventory schema with Prisma. Include SQL migrations for checks/indexes not expressible directly in the pinned Prisma version. Seed two customers and an admin with development-only credentials. Add Argon2id through Bun.password, JWT access cookies, opaque rotating refresh sessions, realm checks, CSRF/Origin protection, and server-side permissions. Add public published catalog endpoints and basic staff product edits. Generate frontend API types. Test customer-to-admin denial and product visibility. Do not claim registration, MFA, or recovery exists unless implemented.

## 22.4 Prompt 3 — Redux, Axios, storefront, and cart

> Build the storefront against real Express responses: product grid, search/category filter, product detail/variants, persisted cart, and checkout form. Use Redux Toolkit slices and createAsyncThunk with Axios, not a query library. Add a safe App Router Redux provider, typed hooks, serializable error handling, request cancellation, stale-search protection, and private-state reset on logout. Use separate browser/server Axios clients and bounded single-flight refresh. Add guest/customer cart ownership and deterministic merge. Add Redis cache-aside to public catalog reads with graceful database fallback and post-commit invalidation. No fake prices, decorative buttons, or frontend database access.

## 22.5 Prompt 4 — Correct checkout

> Implement checkout with Prisma interactive transactions, PostgreSQL inventory row locking through safe parameterized queries, reservation records, authoritative snapshots/totals, simulated payment, durable idempotency, status history, and transactional outbox. Checkout reserves; processing commits; pending/confirmed cancellation releases. Keep external network calls out of the transaction. Handle idempotency uniqueness races without continuing inside an aborted transaction. Add real PostgreSQL tests for final-unit races, duplicate keys, rollback, cross-customer denial, and cancellation/processing races. Prioritize passing these tests before adding screens.

## 22.6 Prompt 5 — Customer and staff journey

> Build customer orders/detail/cancel and staff dashboard/products/orders. Use Redux Toolkit and Axios for interactive requests. All writes call Express, enforce ownership/permissions, validate state transitions, and display normalized errors. Refresh affected slices after successful writes. Dashboard values come from PostgreSQL. Include loading, empty, forbidden, expired-session, stock-conflict, and success states. Add a Playwright golden-path test through purchase and staff processing. Do not add unimplemented navigation.

## 22.7 Prompt 6 — Worker and verified AI

> Add a separate Bun worker using BullMQ and an outbox dispatcher. Demonstrate one notification with bounded retries and duplicate-aware handling. Add a shared assistant UI and three surface routes using a server-only Axios ChatterMate adapter only after the actual provider contract is supplied and verified. Scope context by user/permission, enforce quotas/timeouts, and show a labelled disabled/demo mode when unavailable. Do not invent endpoints, streaming, usage numbers, or tool support. Keep commerce mutations outside AI execution.

## 22.8 Prompt 7 — Deployment and evidence

> Audit the implementation against CLAUDE.md without rewriting working modules. Produce pinned Bun Dockerfiles, persistent Compose services, proxy routing, Prisma migration release steps, graceful shutdown, and health/readiness checks. Verify Next.js production packaging and Bun startup. Run types, builds, critical PostgreSQL tests, and browser smoke tests where supported. Document actual commands/results, checks not executed, clean setup/deploy instructions, backup/restore procedure, and KNOWN_LIMITATIONS.md. Do not label the app production-ready solely because containers start.

---

# 23. What makes the submission stand out

## 23.1 One connected commerce workflow

Demonstrate:

1. Browse a real product.
2. Select a variant.
3. Add it to a persisted cart.
4. Place an order without a payment gateway.
5. See the order in the customer portal.
6. See the same order in the admin queue.
7. Process it as staff.
8. Return to the customer timeline and show the update.

## 23.2 Evidence of correctness

Show:

- Final-unit race test.
- Duplicate-checkout protection.
- Ownership denial.
- Correct reservation/commit/release behavior.

These are stronger differentiators than additional decorative dashboard cards.

## 23.3 A manageable backend

Explain:

- Modular service boundaries.
- Prisma transactions and SQL where required.
- Separate API/worker processes.
- Durable outbox.
- Explicit Redux/Axios data lifecycle.
- Useful logs and reproducible deployment.

## 23.4 Honest handover

Deliver:

- Stable demo URL.
- One-command or clearly documented local setup.
- Deterministic development seeds.
- Tested version list.
- Actual test results.
- Architecture notes.
- Known limitations and next steps.

### Suggested demo introduction

> This is a single-retailer commerce platform built in a Bun-powered TypeScript monorepo. Next.js serves the storefront, customer, and staff experiences. Redux Toolkit and Axios manage interactive frontend data, while Express owns the business API. Prisma connects that API to PostgreSQL, which remains authoritative for prices, stock, and orders. I will demonstrate a purchase, customer ownership, staff processing, and duplicate-checkout protection. Redis accelerates selected public reads and supports background infrastructure. The documentation separates this working two-day slice from the full production roadmap.

---

# 24. Definition of done

For your deadline, the project is ready to submit when:

- [ ] Backend and Frontend live in the requested two-folder monorepo.
- [ ] Bun versions and dependency compatibility are documented.
- [ ] Next.js, Express, and worker run as separate long-lived services.
- [ ] Prisma migrations reproduce the schema on a clean database.
- [ ] Redux Toolkit and Axios drive the interactive frontend without competing state libraries.
- [ ] Browser and server API calls use the correct paths and credential boundaries.
- [ ] Catalog → cart → checkout → customer order → staff processing works.
- [ ] PostgreSQL persists business data across restarts.
- [ ] Inventory reservations, commits, and releases balance.
- [ ] Idempotency prevents duplicate orders.
- [ ] Ownership and staff permission checks are enforced by Express.
- [ ] Redis has a specific purpose and documented failure behavior.
- [ ] Live AI is verified, or unavailable/demo behavior is labelled honestly.
- [ ] Critical test outcomes are recorded accurately.
- [ ] Deployment, backup procedure, and limitations are documented.

---

## Final recommendation

**Use Bun + Next.js + Redux Toolkit + Axios + Express + Prisma + PostgreSQL, with narrowly scoped Redis/BullMQ infrastructure.**

This matches your JavaScript/TypeScript background and repository preference. Keep the architecture complete but the two-day feature slice small: a connected, tested buying-and-fulfillment journey is the strongest result you can realistically deliver.

**Start with the compatibility/foundation prompt, deploy a minimal skeleton early, and make correct checkout the first major milestone.**

---

*yourMate is a placeholder name. This document intentionally replaces the earlier package manager, query-state library, HTTP-client choice, and ORM with Bun, Redux Toolkit, Axios, and Prisma. The non-serverless deployment model, Backend/Frontend repository layout, PostgreSQL authority, and two-day delivery constraints remain unchanged.*
