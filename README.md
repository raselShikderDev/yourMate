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

The repository does not currently contain Prisma migrations. Prepare and review a migration history and the inventory and order-number constraints before initializing a new database; do not run `migrate dev` against an existing database without reviewing the changes. The storefront uses fixtures and is not connected to this API.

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
├── docs/            # Documentation and build logs
├── .env.example     # Environment variables
├── compose.dev.yml  # Docker services
└── memory.md        # Project memory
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

- Full architecture plan in `docs/YourMate-Architecture-and-Delivery Plan.md`
- Generated code documentation in `docs/yourMate E-Commerce App.md`
- Known limitations in `KNOWN_LIMITATIONS.md`
