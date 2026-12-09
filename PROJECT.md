# ShopMate — Status, Limitations & Integration Plan

This file combines the project's known limitations and the active
frontend-to-backend integration checklist. It is the single source of truth
for what is deliberately out of scope and what work remains.

## Known limitations

ShopMate is a single-retailer development build. Do not treat fixture-mode
behavior or a successful local build as production readiness.

### Deliberately out of scope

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

Checkout uses a simulated payment record. An order marked paid does **not**
mean money was collected. Cancelling an order releases applicable reserved
inventory but does not issue a refund or update the simulated payment record.

### Frontend fixture mode

- Frontend service functions use in-memory fixtures and a simulated delay.
  They do **not** call the backend. Data resets on a page reload.
- Fixture sign-in is not password authentication: a recognized demo email
  accepts any 12–128 character password. Do not use fixture mode as an
  access-control boundary.
- The demo customer is `maya.chen@example.com`; the demo staff member is
  `jordan.reed@example.com`.
- Fixture inventory does not reproduce PostgreSQL row locks or per-warehouse
  allocation. Backend integration tests, not the UI demo, must verify
  checkout races.
- The standalone root `app/page.tsx` preview is separate from
  `Frontend/src/app`. It is not the complete ShopMate application.
- Product illustrations are decorative collection artwork, not product
  photographs.

---

## Integration plan

The frontend currently runs entirely on typed, in-memory fixtures.
`Frontend/src/lib/api/client.ts` is configured for same-origin `/api/v1`,
credentials, the CSRF header, normalized Problem Details, and one-at-a-time
refresh. **Do not convert pages or Redux slices to direct Axios calls.**
Change only the bodies of the service functions listed below, keeping their
signatures and return types.

For a JSON response, return `response.data`. For `204` logout, await the
request and return `void`. Preserve integer-cent prices and lowercase public
order statuses.

### Before converting services

- [ ] Run backend schema validation, migrations, type-check, and relevant integration tests. Verify the stock CHECK constraint and order-number sequence in the test database.
- [ ] Route browser requests for `/api/v1/*` to the backend on the **same origin** as Next.js. This needs a trusted proxy or an intentional Next.js rewrite; it is not configured by the current `next.config.ts`.
- [ ] Confirm the backend cookie paths, `Secure` setting under HTTPS, CORS origin, and `X-CSRF-Token` behavior in the target environment.
- [ ] Compare the actual nested `address` and `items` fields from `GET /account/orders/:orderNumber` and `GET /admin/orders/:orderNumber` with `Frontend/src/features/orders/types.ts`. The backend repository projection determines the exact nested shape.
- [ ] Retain the `// INTEGRATION POINT: replace body with apiClient call` marker until each function is converted and tested.

### Convert in this order

#### 1. Public catalog — `Frontend/src/features/catalog/api.ts`

- [ ] `listCategories()` → `GET /store/categories`
- [ ] `listProducts(query)` → `GET /store/products` with query parameters
- [ ] `getProduct(slug)` → `GET /store/products/:slug`

Verify category filtering, case-insensitive search, pagination,
inactive-product handling, and stock display.

#### 2. Cart — `Frontend/src/features/cart/api.ts`

- [ ] `getCart()` → `GET /store/cart`
- [ ] `addCartItem(input)` → `POST /store/cart/items`
- [ ] `updateCartItem(variantId, input)` → `PATCH /store/cart/items/:variantId`
- [ ] `removeCartItem(variantId)` → `DELETE /store/cart/items/:variantId`

For guests, call `getCart()` before the first mutation: the GET initializes
the guest and readable CSRF cookies. The browser sends the HttpOnly cart
cookie automatically. Verify the 1–10 quantity cap and stock conflicts.

#### 3. Authentication — `Frontend/src/features/auth/api.ts`

- [ ] `register(input)` → `POST /auth/register`
- [ ] `login(input)` → `POST /auth/login`
- [ ] `refresh()` → `POST /auth/refresh`
- [ ] `logout()` → `POST /auth/logout`
- [ ] `getMe()` → `GET /auth/me`

The backend, not the frontend, merges a live guest cart at customer login.
After switching login and registration, reload the cart so Redux reflects
the server cart. Do not store access tokens, refresh tokens, CSRF tokens, or
passwords in Redux or localStorage. Test missing CSRF, role restrictions,
refresh rotation, and an expired access cookie.

#### 4. Customer orders — `Frontend/src/features/orders/api.ts`

- [ ] `listCustomerOrders(query)` → `GET /account/orders`
- [ ] `getCustomerOrder(orderNumber)` → `GET /account/orders/:orderNumber`
- [ ] `cancelCustomerOrder(orderNumber)` → `POST /account/orders/:orderNumber/cancel`

Verify pagination, ownership returning `404` rather than `403`, redacted
history reasons, and cancellation only from pending or confirmed. Refresh
the list after a cancellation.

#### 5. Staff orders — `Frontend/src/features/admin/api.ts`

- [ ] `listStaffOrders(query)` → `GET /admin/orders`
- [ ] `getStaffOrder(orderNumber)` → `GET /admin/orders/:orderNumber`
- [ ] `transitionStaffOrder(orderNumber, input)` → `POST /admin/orders/:orderNumber/transition`

Verify staff-only access, search and status filters, reason validation, and
legal next states. Keep `Frontend/src/lib/order-state.ts` synchronized with
`Backend/src/orders/order-state.ts`; the backend remains authoritative.

#### 6. Checkout — `Frontend/src/features/checkout/api.ts`

- [ ] `placeOrder(input, idempotencyKey)` → `POST /store/checkout` with `Idempotency-Key` header

Convert checkout last so cart identity, CSRF, and auth already work. On an
uncertain network result, retry with the **same key and unchanged body**.
Changing the address or shipping method requires a new key. Never compute
authoritative totals in the browser. Verify empty-cart `422`,
conflicting-key `409`, stock-shortage `409`, and identical-response replay.

### Final integration checks

- [ ] Search `Frontend/src/features` for fixture imports; no converted service should call a fixture.
- [ ] Search for direct `apiClient` usage outside `src/features/*/api.ts`; feature pages and slices should not issue HTTP requests.
- [ ] Run frontend type-check, build, and tests after each conversion. Replace fixture expectations with API-aware tests rather than claiming the fixture suite proves network integration.
- [ ] Run the backend auth, checkout race/idempotency, order ownership, and transition tests against an isolated migrated database.
- [ ] Exercise guest checkout, customer checkout, guest-cart merge, order cancellation, staff transitions, and refresh in a browser with cookies enabled.
- [ ] Audit accessibility in both light and dark modes, keyboard navigation, error messages, and 375px mobile layout.

---

## Deployment work still required

- Convert each service function listed above from fixtures to the configured Axios client.
- Serve `/api/v1` on the same browser origin as Next.js, or configure a trusted reverse proxy. `Frontend/next.config.ts` does not currently define a backend rewrite.
- Check actual order-detail JSON against frontend nested address and item types before switching order services.
- Verify production cookie security, trusted proxy and HTTPS settings, CORS origin, secrets, database backup and recovery, migrations, observability, and rate-limit behavior in the deployment environment.
- Run type-checks, builds, unit tests, integration tests, and browser accessibility checks locally.
- Review and test the Prisma migration history against an isolated copy before deployment. Existing databases without migration history must be verified and baselined explicitly; see the README.
