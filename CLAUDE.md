# yourMate — Project Instructions

This file contains project-specific architecture and development workflows for the
yourMate e-commerce application.

## Git Commit & Push Policy (strict)

When committing or pushing in this repository:

- **No Co-Authored-By trailer.** Do not add `Co-Authored-By: Claude Code
  <noreply@anthropic.com>` or any other co-author trailer to commit messages.
- **Commits must attribute to the user's own git identity** (Rasel SHikder /
  rasel.sikder777.rk@gmail.com) so the work reflects directly on their profile
  activity.
- **The user makes the push.** When the user asks to push, they want the commit
  attributed to them and visible in their GitHub activity graph.
- Do not attribute work to the AI in the commit message body or description.

## Architecture Overview

yourMate is a production-grade, single-retailer e-commerce platform architected as
a Bun monorepo with:

- **Backend**: Express 5 REST API with Prisma ORM, PostgreSQL 16 (via Neon), and
  Redis
- **Frontend**: Next.js App Router with React 19, Redux Toolkit, and shadcn/ui
- **Infrastructure**: Local Docker Compose for PostgreSQL and Redis (development
  only; production uses Neon DB + Vercel-hosted Redis)

## Repository Structure

```
yourMate/
├── Backend/              # Express API server
│   ├── src/
│   │   ├── app.ts      # Express app configuration
│   │   ├── server.ts   # HTTP server with graceful shutdown
│   │   ├── config/     # Environment configuration
│   │   ├── lib/        # Shared libraries (Prisma, Redis, etc.)
│   │   ├── middleware/ # Express middleware
│   │   └── modules/    # Business logic modules
│   ├── prisma/           # Database schema and migrations
│   └── tests/            # Backend tests
├── Frontend/             # Next.js frontend application
│   ├── src/
│   │   ├── app/          # Next.js App Router pages
│   │   ├── components/ui/ # shadcn/ui components
│   │   ├── features/     # Feature-specific code
│   │   ├── lib/          # Shared utilities
│   │   └── store/        # Redux store configuration
│   └── tests/            # Frontend tests
└── docs/                 # Documentation
```

## Development Workflow

### 1. Start Services

```bash
# Start PostgreSQL and Redis (local development only)
mv not.compose.dev.yml.saved compose.dev.yml
docker compose up -d
```

That starts PostgreSQL (user `yourMate`, db `yourMate_dev`) and Redis. If you
already run Postgres/Redis another way, skip this and point the env at them
instead.

### 2. Backend Development

```bash
cd Backend
bun install
bunx prisma generate
bunx prisma migrate deploy     # apply migrations to your database
bun seed                       # load sample catalog + users (optional)
bun run dev                    # API on http://localhost:4000
```

### 3. Frontend Development

```bash
cd Frontend
bun install
bun run dev                    # app on http://localhost:3000
```

The frontend proxies `/api/v1/*` to `http://localhost:4000`, so the API must be
running first. Open http://localhost:3000.

## Key Features

### Backend API Endpoints

- `/api/v1/auth` - Authentication (register, login, refresh, logout, MFA)
- `/api/v1/store` - Public catalog and cart
- `/api/v1/store/checkout` - Checkout with idempotency (flat body, not wrapped)
- `/api/v1/account` - Customer account and orders
- `/api/v1/admin` - Admin panel and order management

### Frontend Pages

- Storefront: Home (hero, trust strip, categories grid, featured products,
  how-it-works, customer reviews, popular brands, newsletter signup),
  product listing, product detail
- Offers: Public deals page (`/offers`) with filtering, sorting, and a
  countdown; deals are set by admins per product (`offerPercent`,
  `offerLabel`, `offerEndsAt`) and served from the backend catalog
- Cart: Shopping cart management
- Checkout: Multi-step checkout flow
- Auth: Login and registration
- Account: Customer order history
- Admin: Staff order management

## Technology Stack

### Backend

- **Runtime**: Bun
- **Framework**: Express 5
- **Database**: PostgreSQL 16 with Prisma ORM
- **Cache**: Redis
- **Authentication**: JWT with refresh tokens
- **Validation**: Zod
- **Security**: Helmet, CORS, CSRF protection
- **Logging**: Pino

### Frontend

- **Framework**: Next.js App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **State Management**: Redux Toolkit
- **Forms**: React Hook Form + Zod
- **HTTP Client**: Axios

## Important Notes

### Security

- Passwords use Argon2id via Bun.password
- JWT access tokens are HttpOnly cookies
- Refresh tokens are rotated on each use
- CSRF protection for unsafe methods
- Rate limiting on authentication endpoints

### Data Management

- Money is stored as integer cents (no floating points)
- Inventory reservations use PostgreSQL row locking
- Checkout is idempotent using request hashing
- Order state machine enforces valid transitions

### Performance

- Public catalog can be cached in Redis
- Axios client has built-in retry logic
- Graceful shutdown on SIGTERM/SIGINT

## Testing

### Backend Tests

```bash
cd Backend
bun test
```

Integration suites are in `Backend/tests/integration/` and require
`TEST_DATABASE_URL` and `TEST_REDIS_URL` pointing at disposable services. To run
the integration suites, export those two variables before invoking
`bunx vitest run tests/integration`. The test database and cache are disposable;
do not point these tests at shared or production services.

### Frontend Tests

```bash
cd Frontend
bun test
```

## Known Limitations

See the "Known limitations (honest)" section in `README.md`:

- Real payments (simulated only)
- Tax calculations
- Coupons and discounts
- Returns and refunds
- Product reviews
- Support tickets
- Multi-tenancy
- Real email service
- MFA authentication (backend enforces `mfa_required` for enrolled accounts;
  there is **no frontend UI** to enroll or complete MFA from the storefront)

## Integration Points

The frontend service functions are marked with `// INTEGRATION POINT: replace
body with apiClient call` comments. These should be replaced with actual API
calls when integrating the frontend with the backend. See the API surface
section in `README.md` for the current state of the conversion.

## API Documentation

See the API surface section in `README.md` for complete API endpoint
documentation.
