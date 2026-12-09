# yourmate E-Commerce App

A single-retailer e-commerce development project structured as a Bun monorepo. The frontend is an interactive fixture-based demo, independent of the backend. It does not persist data, authenticate real users, or collect payments. See [Known limitations](KNOWN_LIMITATIONS.md) before deploying.

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) (v1.1+ recommended)
- [Docker](https://www.docker.com/) & Docker Compose

### 1. Start Services

```bash
# Start PostgreSQL and Redis
docker compose -f compose.dev.yml up -d
```

### 2. Setup Backend

Configure the values in `Backend/.env.example` in your environment before starting the backend. Use unique, securely generated secrets and seed passwords; never use the example values in production. The backend and seed script use `NEON_DATABASE_URL` when available, falling back to `DATABASE_URL`. In test mode they use `DATABASE_URL` only. Prisma CLI commands read `DATABASE_URL` directly, which may point to a different database.

Prisma migrations are in `Backend/prisma/migrations`. For a **new, empty** database, review the migrations and run `bunx prisma migrate deploy` from `Backend` with `DATABASE_URL` explicitly set to the intended database. Never run `migrate dev`, `db push`, or a reset against an existing database as a baselining shortcut. The storefront uses fixtures and is not connected to this API.

For an **existing** database with no Prisma migration history, back it up and confirm the exact database and schema first. Compare the live schema to `schema.prisma` with `prisma migrate diff` and independently verify all five CHECK constraints, the case-sensitive `"yourMate_order_number_seq"` definition and its position relative to every existing order number. Prisma's diff does not verify CHECK constraints or sequence state. Resolve any differences through separately reviewed migrations; do not simply mark mismatched objects as applied. Only after verifying that the existing objects exactly match the two migrations, record each as applied with `prisma migrate resolve --applied 20261206000000_initial` and `prisma migrate resolve --applied 20261206000100_checkout_invariants`, in that order. These commands modify migration metadata and require explicit approval for the target database. If migration history already exists, stop and reconcile it rather than replacing it. Test the full procedure on an isolated copy before using it on a live database.

On the connected Neon database inspected during preparation, Prisma reported no schema differences; all five named CHECK constraints and the mixed-case sequence exist. There was no Prisma migration history, and no orders at the time of inspection. This is a point-in-time observation, not authorization to baseline or deploy; recheck the exact target before doing so.

```bash
cd Backend
bun install
bunx prisma generate
bun run dev
```

### 3. Setup Frontend

```bash
cd Frontend
bun install
bun run dev
```

## Project Structure

```
yourCommerce/
├── Backend/          # Express API with Prisma ORM
├── Frontend/         # Next.js storefront
├── docs/            # Documentation (API reference)
├── PROJECT.md       # Status, known limitations, and integration plan
├── .env.example     # Environment variables
├── compose.dev.yml  # Docker services
└── CLAUDE.md        # AI assistant instructions
```

## Features

- Authentication (register, login, JWT)
- Product catalog with categories
- Shopping cart (guest + authenticated)
- Checkout with idempotency
- Order management
- Admin panel
- Responsive UI with shadcn/ui

## Stack

- **Backend**: Bun, Express 5, Prisma, PostgreSQL, Redis
- **Frontend**: Next.js, React, Redux, Tailwind CSS
- **Testing**: Vitest, Supertest, Testing Library

## Development

You can run the applications using the root `package.json` scripts:

- **Start Infrastructure**: `bun run docker:up` (Starts Postgres & Redis)
- **Run Backend**: `bun run dev:backend`
- **Run Frontend**: `bun run dev:frontend`
- **Build All**: `bun run build:backend && bun run build:frontend`
- **Run Tests**: `bun run test`

Alternatively, you can navigate to the `Backend` or `Frontend` directories and use `bun run dev`.

### Health & Docs
- Check API health at `http://localhost:4000/api/v1/healthz` and dependency readiness at `http://localhost:4000/api/v1/readyz`.
- See [API docs](docs/API.md).

## Notes

- API reference in `docs/API.md`
- Status, known limitations, and the frontend integration checklist in `PROJECT.md`
