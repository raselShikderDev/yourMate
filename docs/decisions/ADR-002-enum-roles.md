# ADR-002: Enum-based roles instead of a permissions table

## Status
Accepted

## Date
2026-12-11

## Context
The back office needs four access tiers (CUSTOMER, STAFF, ADMIN, SUPER_ADMIN).
We had to choose between storing permissions in the database (a
`Permission`/`RolePermission` RBAC model) or encoding a fixed set of tiers in an
enum and gating routes by tier.

The access plan deliberately ruled out a database-driven RBAC model: there is a
single retailer and a handful of back-office users. Per-user custom permissions
are not a requirement.

## Decision
Use a `Role` enum on the `User` model with four values, ordered lowest to
highest: `CUSTOMER`, `STAFF`, `ADMIN`, `SUPER_ADMIN`. Gate routes with
middleware helpers (`requireStaff`, `requireAdmin`, `requireSuperAdmin`, and a
general `requireRole(...tiers)`). The frontend filters its admin navigation by
tier for convenience only.

## Alternatives Considered

### Database-driven RBAC (`Permission` + `RolePermission` tables)
- Pros: Permissions could be changed without a deploy; fully dynamic.
- Cons: Extra tables, joins on every authorization check, and an admin UI to
  manage permissions — significant build and maintenance cost for a handful of
  users who never need per-user overrides.
- Rejected: Over-engineering for the stated scale.

### Boolean flags on the user (e.g. `isAdmin`, `canManageCatalog`)
- Pros: Simple columns.
- Cons: Flags multiply and quickly become inconsistent (is `canManageCatalog`
  implied by `isAdmin`?). No meaningful ordering between tiers.
- Rejected: Ordering is exactly what makes the tier model easy to reason about.

### Client-side-only gating
- Pros: Zero backend work.
- Cons: Anyone could call the API directly. Hiding a button is not security.
- Rejected outright: The backend re-checks the role on every admin route.

## Consequences
- Adding a new tier is a Prisma enum change plus a migration, and editing the
  gate helpers. That is acceptable because tiers change rarely.
- The four tiers have a strict ordering, so "ADMIN and above" is a single
  comparison, and the frontend can compute nav visibility from a rank map.
- Authorization logic lives in the backend only. The frontend nav filter is
  cosmetic; it cannot grant access.
- The last active Super Admin cannot be demoted, so the system can never be
  locked out of role management.
