# ADR-003: Cookie sessions with CSRF protection

## Status
Accepted

## Date
2026-12-11

## Context
The storefront and back office both run in a browser and talk to the API over a
same-origin proxy. We needed an authentication mechanism that works without
cross-site credential complexity and resists both XSS token theft and CSRF
request forgery. The frontend is React and could store a token in memory or
localStorage, but that is readable by any injected script.

## Decision
Use HttpOnly cookies for both tokens, protected by the double-submit CSRF
pattern:

- **Access token** — a short-lived (15 min) JWT in an `HttpOnly` cookie. It
  carries the user id and role; the role gate reads it on every request.
- **Refresh token** — an opaque random string, stored **hashed** in the
  `RefreshSession` table, valid 30 days, in an `HttpOnly` cookie scoped to
  `/api/v1/auth`. It is **rotated on every use**. Presenting a token that has
  already been rotated revokes the entire session family (theft detection).
- **CSRF token** — a non-HttpOnly cookie. Any unsafe request must echo it in the
  `X-CSRF-Token` header; the server compares the two values.

## Alternatives Considered

### Bearer token in localStorage (Authorization header)
- Pros: No CSRF risk (no ambient credentials); simple.
- Cons: Readable by any XSS payload; requires manual refresh handling; no
  first-party cookie means CORS and `credentials` complexity.
- Rejected: HttpOnly cookies keep tokens out of reach of injected scripts.

### Server-side sessions (session id cookie, state in Redis)
- Pros: Instantly revocable server-side.
- Cons: Requires a Redis/session lookup on every request; the JWT already lets
  the role gate authorize statelessly.
- Rejected: The refresh-session table already gives revocation where it matters
  (logout, suspension, token reuse) without a per-request store read.

### No CSRF protection (rely on SameSite)
- Pros: Less code.
- Cons: `SameSite=Lax` still allows some cross-site top-level POST navigations;
  defense-in-depth argues for an explicit token.
- Rejected: The double-submit token is cheap and removes the ambiguity.

## Consequences
- Tokens are not readable by JavaScript, so an XSS bug cannot exfiltrate them.
- Every unsafe request must carry the CSRF header; the Axios client attaches it
  automatically, so callers do not think about it.
- Refresh rotation gives theft detection: a replayed refresh token kills the
  session family.
- Suspending a user or logging out revokes refresh sessions, so an existing
  refresh token stops working immediately; the access token dies within 15 minutes.
- Cookies must be configured correctly per environment (`Secure` under HTTPS,
  correct `path`). This is listed as a deployment checklist item.
