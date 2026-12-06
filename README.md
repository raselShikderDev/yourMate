# yourmate E-Commerce App

A production-grade, single-retailer e-commerce platform architected as a Bun monorepo.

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

The backend and seed script use `NEON_DATABASE_URL` when available, falling back to `DATABASE_URL`. In test mode they use `DATABASE_URL` only. Prisma CLI commands read `DATABASE_URL` directly from the schema, so verify its target before running a migration; it may differ from the backend's Neon database. The storefront still uses fixtures until the frontend services are connected to the API.

```bash
cd Backend
bun install
bunx prisma generate
bunx prisma migrate dev
bun seed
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
- Check API health at `http://localhost:3000/api/v1/healthz`
- See API docs in `[docs/API.md](docs/API.md)`

## Notes

- Full architecture plan in `docs/YourMate-Architecture-and-Delivery Plan.md`
- Generated code documentation in `docs/yourMate E-Commerce App.md`
- Known limitations in `docs/KNOWN_LIMITATIONS.md`
