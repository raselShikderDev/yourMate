# ADR-001: Bun monorepo with two apps

## Status
Accepted

## Date
2026-12-11

## Context
yourMate is a single retailer's storefront plus back office. We needed one
runtime for both a Next.js frontend and an Express API, with fast installs and
fast type-checking across two apps that share nothing at runtime but live in one
repository.

## Decision
Use Bun as the single runtime and package manager, with a two-app layout:
`Backend/` (Express 5 API) and `Frontend/` (Next.js). Each app has its own
`package.json`. There is no shared runtime package between them — the frontend
talks to the backend only over HTTP.

## Alternatives Considered

### Node.js + npm/yarn workspaces
- Pros: Larger ecosystem, more tutorials.
- Cons: Slower installs and slower script startup; we would still need a second
  tool for TypeScript execution in dev.
- Rejected: Bun's single-toolchain model (runtime, package manager, test runner,
  TypeScript) removes configuration that Node setups carry separately.

### Nx / Turborepo monorepo tooling
- Pros: Task caching and dependency graphs.
- Cons: Only two apps with no shared packages — the graph is trivial. Added
  tooling and config with no payoff at this size.
- Rejected: Over-engineering for two independent apps.

### Separate repositories
- Pros: Independent deployment.
- Cons: Frontend and backend change together on every feature (a new endpoint and
  its caller land in the same commit). Two repos would mean coordinated PRs.
- Rejected: The apps are coupled by an API contract that changes feature-by-feature.

## Consequences
- One toolchain to install and one set of commands to document.
- `bun.lock` is per app, not per repo root, because each app is installed separately.
- The frontend's only knowledge of the backend is the `/api/v1` contract and the
  dev proxy target. Nothing is imported across the boundary.
- Bun-specific APIs (for example `Bun.password` for Argon2id hashing) are used in
  the backend. Moving off Bun would require replacing those call sites.
