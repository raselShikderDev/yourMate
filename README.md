# yourMate

yourMate is a single-retailer e-commerce project organized as a Bun monorepo:

- `Backend/`: Express 5 API, Prisma, PostgreSQL 16, Redis, and tests.
- `Frontend/`: Next.js App Router storefront, customer account, and staff order desk.
- `docs/API.md`: API endpoints and response contracts.
- `INTEGRATION.md`: the fixture-to-API conversion checklist.
- `KNOWN_LIMITATIONS.md`: deliberately excluded capabilities and remaining verification work.

**Current integration state:** the frontend is fixture-backed. Its Axios client is configured but no feature service calls it yet. The separate root `app/page.tsx` browser preview is a standalone demo, not the Next.js storefront.

## Requirements

Install Bun and Docker with Docker Compose. Use a Node.js version supported by the installed Next.js toolchain. Commands below assume a POSIX-compatible shell and the default development credentials in `.env.example`.

## Start local infrastructure

From the repository root:
