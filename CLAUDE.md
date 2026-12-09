# ShopMate - Project Instructions

This file contains project-specific architecture and development workflows for the ShopMate e-commerce application.

## Git Commit & Push Policy (strict)

When committing or pushing in this repository:

- **No Co-Authored-By trailer.** Do not add `Co-Authored-By: Claude Code <noreply@anthropic.com>` or any other co-author trailer to commit messages.
- **Commits must attribute to the user's own git identity** (Rasel SHikder / rasel.sikder777.rk@gmail.com) so the work reflects directly on their profile activity.
- **The user makes the push.** When the user asks to push, they want the commit attributed to them and visible in their GitHub activity graph.
- Do not attribute work to the AI in the commit message body or description.

## Architecture Overview

ShopMate is a production-grade, single-retailer e-commerce platform architected as a Bun monorepo with:

- **Backend**: Express 5 REST API with Prisma ORM, PostgreSQL 16, and Redis
- **Frontend**: Next.js App Router with React 19, Redux Toolkit, and shadcn/ui
- **Infrastructure**: Docker Compose for PostgreSQL and Redis

## Repository Structure

```
yourCommerce/
├── Backend/          # Express API server
│   ├── src/
│   │   ├── app.ts    # Express app configuration
│   │   ├── server.ts # HTTP server with graceful shutdown
│   │   ├── config/  # Environment configuration
│   │   ├── lib/      # Shared libraries (Prisma, Redis, etc.)
│   │   ├── middleware/ # Express middleware
│   │   └── modules/  # Business logic modules
│   ├── prisma/       # Database schema and migrations
│   └── tests/        # Backend tests
├── Frontend/         # Next.js frontend application
│   ├── src/
│   │   ├── app/      # Next.js App Router pages
│   │   ├── components/ui/ # shadcn/ui components
│   │   ├── features/ # Feature-specific code
│   │   ├── lib/      # Shared utilities
│   │   └── store/    # Redux store configuration
│   └── tests/        # Frontend tests
└── docs/             # Documentation
```

## Development Workflow

### 1. Start Services
```bash
# Start PostgreSQL and Redis
docker compose -f compose.dev.yml up -d
```

### 2. Backend Development
```bash
cd Backend
bun install
bunx prisma generate
bunx prisma migrate dev
bun seed
bun run dev
```

### 3. Frontend Development
```bash
cd Frontend
bun install
bun run dev
```

## Key Features

### Backend API Endpoints
- `/api/v1/auth` - Authentication (register, login, refresh, logout)
- `/api/v1/store` - Public catalog and cart
- `/api/v1/store/checkout` - Checkout with idempotency
- `/api/v1/account` - Customer account and orders
- `/api/v1/admin` - Admin panel and order management

### Frontend Pages
- Storefront: Home, product listing, product detail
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
`TEST_DATABASE_URL` and `TEST_REDIS_URL` pointing at disposable services. The
former `bun run test:integration:isolated` runner has been removed because it
referenced a `compose.test.yml` that was never in the repo. To run the
integration suites, provision your own temporary PostgreSQL and Redis on
loopback ports and export those two variables before invoking
`bunx vitest run tests/integration`. The test database and cache are disposable;
do not point these tests at shared or production services.

### Frontend Tests
```bash
cd Frontend
bun test
```

## Known Limitations

See `PROJECT.md` for features not implemented:
- Real payments (simulated only)
- Tax calculations
- Coupons and discounts
- Returns and refunds
- Product reviews
- Support tickets
- Multi-tenancy
- Real email service
- MFA authentication

## Integration Points

The frontend service functions are marked with `// INTEGRATION POINT: replace body with apiClient call` comments. These should be replaced with actual API calls when integrating the frontend with the backend. The full ordered checklist of services to convert, plus the final integration checks, lives in `PROJECT.md`.

## API Documentation

See `docs/API.md` for complete API endpoint documentation.
