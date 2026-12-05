# Known limitations

yourMate is a single-retailer development build. Do not treat fixture-mode behavior or a successful local build as production readiness.

## Deliberately out of scope

- ChatterMate AI.
- Real payments or payment-provider webhooks.
- Tax calculation.
- Coupons and promotions.
- Returns and refunds workflows.
- Product reviews.
- Support tickets.
- Real email delivery.
- Multi-factor authentication.
- Multi-tenancy.
- Real carrier rates, labels, or tracking.

Checkout uses a simulated payment record. An order marked paid does **not** mean money was collected. Cancelling an order releases applicable reserved inventory but does not issue a refund or update the simulated payment record.

## Frontend fixture mode

- Frontend service functions use in-memory fixtures and a simulated delay. They do **not** call the backend. Data resets on a page reload.
- Fixture sign-in is not password authentication: a recognized demo email accepts any 12–128 character password. Do not use fixture mode as an access-control boundary.
- The demo customer is `maya.chen@example.com`; the demo staff member is `jordan.reed@example.com`.
- Fixture inventory does not reproduce PostgreSQL row locks or per-warehouse allocation. Backend integration tests, not the UI demo, must verify checkout races.
- The standalone root `app/page.tsx` preview is separate from `Frontend/src/app`. It is not the complete yourMate application.
- Product illustrations are decorative collection artwork, not product photographs.

## Integration and deployment work still required

- Convert each service function listed in `INTEGRATION.md` from fixtures to the configured Axios client.
- Serve `/api/v1` on the same browser origin as Next.js, or configure a trusted reverse proxy. `Frontend/next.config.ts` does not currently define a backend rewrite.
- Check actual order-detail JSON against frontend nested address and item types before switching order services.
- Verify production cookie security, trusted proxy and HTTPS settings, CORS origin, secrets, database backup and recovery, migrations, observability, and rate-limit behavior in the deployment environment.
- Run type-checks, builds, unit tests, integration tests, and browser accessibility checks locally. These checks have not been run in this conversation.
- Verify the PostgreSQL migration history contains and has applied the inventory CHECK constraint and `yourMate_order_number_seq`. An empty `Backend/prisma/constraints.sql` does not provide either invariant.

No Git commit or GitHub push has been performed in this conversation.
