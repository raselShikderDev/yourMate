# yourMate — Status, Limitations & Remaining Work

This file is the single source of truth for what this build does, what is
deliberately out of scope, and what work remains before deployment.

## Status

yourMate is a single-retailer e-commerce platform. The frontend talks to the
backend over a same-origin `/api/v1` proxy. The default payment provider is
simulated; configure `PAYMENT_PROVIDER=stripe` and `STRIPE_SECRET_KEY` for live
payments.

### Deliberately out of scope

These are genuinely absent and not planned for this build:

- ChatterMate AI. There is no chat, assistant, or LLM integration anywhere in
  the stack.
- Multi-tenancy. The schema has no tenant model and no tenant-scoped data.
- Real carrier rates, labels, or tracking. Shipping costs are two fixed
  development values (`standard` $5.00, `express` $15.00), not live carrier
  quotes, and no labels or tracking are generated.

### Partially implemented

- **Multi-factor authentication (TOTP).** The backend is complete — enrollment,
  challenge, and verification routes are mounted, and login enforces
  `mfa_required` for accounts that have enrolled. There is **no frontend UI**:
  MFA cannot currently be enrolled or completed from the storefront. Do not
  rely on MFA as an access-control boundary until that UI exists.

### Implemented (no longer "out of scope")

Earlier revisions of this file listed the following as out of scope. They have
since been built and wired end-to-end (mounted route + real service + frontend
caller where applicable). Treat them as live features of this build, still
subject to the environment caveats below:

- **Payments.** A real Stripe provider (PaymentIntent, refunds, and HMAC-verified
  webhooks) is implemented behind `Backend/src/lib/payments/provider.ts`. It is
  active only when `PAYMENT_PROVIDER=stripe` **and** `STRIPE_SECRET_KEY` is set;
  the default is a `simulated` provider.
- **Tax calculation.** Real basis-point math in `Backend/src/modules/checkout/tax.ts`,
  applied during checkout.
- **Coupons and promotions.** Admin coupon routes plus per-checkout validation,
  row locking, and redemption.
- **Returns and refunds.** A `refund()` path on the payment provider, triggered
  by a staff order transition to `refunded`.
- **Product reviews.** Public review routes plus a storefront reviews component.
- **Support tickets.** Customer and staff ticket routes, with customer-facing
  ticket UI.
- **Real email delivery.** A nodemailer SMTP mailer used best-effort for order
  confirmations. When `SMTP_HOST` and `MAIL_FROM` are unset it falls back to a
  console logger rather than sending.

Coupons and tickets have backend admin routes mounted (`/admin/coupons`,
`/admin/tickets`) but **no admin frontend pages** yet; the admin panel currently
covers only the order desk. Customer-facing ticket UI does exist.

### Environment caveats

These apply regardless of which features are implemented:

- The storefront is honest about its environment: checkout states that payment
  isn't processed here (with the default simulated provider). With
  `PAYMENT_PROVIDER=stripe` and `STRIPE_SECRET_KEY` configured, real payments are
  processed instead.
- With the default `simulated` provider, a checkout writes a real order row and
  a simulated payment record. An order marked paid does **not** mean money was
  collected. Cancelling an order releases reserved inventory but does not issue
  a refund or update the simulated payment record.
- The storefront does not persist cart/session state across reloads.
- Product illustrations are decorative collection artwork, not product
  photographs.
- Sample accounts (see `Backend/prisma/seed.ts`) are provisioned for
  `customer@yourMate.test`, `staff@yourmate.test`, and (when configured)
  `admin@yourmate.test` and `superadmin@yourmate.test`. These are for
  development/testing, not production authentication.

---

## Remaining work before deployment

The fixture-to-API conversion is complete. What remains is hardening and
finishing:

- [ ] Build the missing admin UI for coupons and tickets (backend routes are
      already mounted).
- [ ] Build the frontend MFA UI so enrollment and challenge completion are
      reachable; until then MFA is enforced only on the backend.
- [ ] Review `Frontend/next.config.ts`. The `/api/v1/*` → `http://localhost:4000`
      rewrite is a development convenience; production needs a trusted reverse
      proxy or an intentional, reviewed rewrite so the browser never talks to a
      hardcoded localhost backend.
- [ ] Confirm the backend cookie paths, `Secure` flag under HTTPS, CORS origin,
      and `X-CSRF-Token` behavior in the target environment.
- [ ] Compare the actual nested `address` and `items` fields from
      `GET /account/orders/:orderNumber` and `GET /admin/orders/:orderNumber`
      against `Frontend/src/features/orders/types.ts`. The backend repository
      projection determines the exact nested shape.
- [ ] Decide which payment provider ships: set `PAYMENT_PROVIDER=stripe` and
      configure `STRIPE_SECRET_KEY` for live payments, or leave the simulated
      provider and state clearly that no money is collected.
- [ ] Configure `SMTP_HOST` and `MAIL_FROM` for real order-confirmation email,
      or accept the console fallback.
- [ ] Verify production cookie security, CORS origin, secrets, database backup
      and recovery, migrations, observability, and rate-limit behavior in the
      deployment environment.
- [ ] Run type-checks, builds, unit tests, integration tests, and browser
      accessibility checks locally (both light and dark modes, keyboard
      navigation, error states, and 375px mobile layout).
- [ ] Review and test the Prisma migration history against an isolated copy
      before deployment. Existing databases without migration history must be
      verified and baselined explicitly; see the README.
