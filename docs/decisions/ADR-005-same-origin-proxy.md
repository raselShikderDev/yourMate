# ADR-005: Same-origin API proxy

## Status
Accepted

## Date
2026-12-11

## Context
The frontend (Next.js, port 3000) and the API (Express, port 4000) run on
different ports in development. Auth uses HttpOnly cookies (ADR-003), which are
only sent automatically when the browser considers the API first-party. A
cross-origin setup would require CORS configuration and careful cookie
`SameSite`/`Secure` handling, and would still be a browser-facing surface that
must be locked down.

## Decision
Have the browser talk only to the frontend origin. Next.js rewrites
`/api/v1/*` to `http://localhost:4000/api/v1/*` in development. The frontend's
Axios client calls relative `/api/v1` paths, so every request is same-origin:
cookies flow automatically and no CORS is needed.

## Alternatives Considered

### Direct cross-origin calls to `http://localhost:4000`
- Pros: No proxy configuration; the browser hits the API directly.
- Cons: Requires CORS with credentials, and `SameSite=None` cookies (which need
  `Secure` and HTTPS) to send auth across origins. More moving parts and more
  ways to get cookie attributes wrong.
- Rejected: Same-origin removes the entire class of cross-origin cookie problems.

### Next.js API routes proxying each endpoint manually
- Pros: Explicit control per endpoint.
- Cons: Every new endpoint needs a matching proxy route; easy to forget one.
- Rejected: A single wildcard rewrite is less code and cannot drift out of sync.

### Server-side rendering that calls the backend directly (no browser-to-API)
- Pros: Fully removes the browser-to-API hop.
- Cons: Client-side interactions (cart, admin tables) still need an API, so this
  does not actually remove the requirement.
- Rejected: Does not solve the problem.

## Consequences
- Auth cookies are first-party, so they are sent automatically and treated as
  first-party by the browser.
- No CORS configuration is needed in development.
- **The rewrite is a development convenience.** In production it must be replaced
  by a trusted reverse proxy or an intentional, reviewed rewrite so the browser
  never talks to a hardcoded `localhost:4000`. This is tracked as a remaining
  work item in `PROJECT.md`.
- The Axios client is configured to reject any non-relative API URL in the
  browser, so a caller cannot accidentally point at an absolute external host.
