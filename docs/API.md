# yourMate API v1

Base path: `/api/v1`. The local backend defaults to `http://localhost:4000`. Send JSON request bodies with `Content-Type: application/json`. The JSON body limit is 100 KB. Money amounts are integer USD cents. Public order statuses and shipping methods are lowercase; auth profile roles are `CUSTOMER` or `STAFF`.

## Authentication and errors

Browser calls use credentials and cookies, not bearer tokens. Session endpoints set `access_token` (HttpOnly, 15 minutes), `refresh_token` (HttpOnly, 30 days, path `/api/v1/auth`), and `csrf_token` (readable by the client). Cookie-authenticated mutations require `X-CSRF-Token` matching `csrf_token`. Registration and login do not require a pre-existing CSRF token. Guest cart writes and guest checkout also require CSRF: call `GET /store/cart` to bootstrap the cookies.

Errors use `application/problem+json` with `type`, `title`, `status`, and `detail`; responses can include `instance` and endpoint-specific extensions. Validation errors are `422` and include `invalid_params`, an array of `{ field, message }`. `401` indicates missing or invalid authentication where required; `403` indicates a role or CSRF failure. Checkout and order conflicts use `409`. A customer requesting an order they do not own receives the same `404` as for a missing order.

Every response has an `X-Request-Id` for correlation.

## Health

| Method and path | Success                                                              | Notes                                                                  |
| --------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `GET /healthz`  | `200` `{ status: "ok" }`                                             | Checks the HTTP process, not its dependencies.                         |
| `GET /readyz`   | `200` `{ status: "ready", checks: { database: "up", redis: "up" } }` | Returns `503` with `status: "not_ready"` if either dependency is down. |

## Auth

Paths below are relative to `/api/v1`.

| Method and path       | Body                                                                      | Success                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `POST /auth/register` | `{ email, password, firstName, lastName }`; password is 12–128 characters | `201` `{ user }`; creates and signs in a customer. A duplicate email returns `409`.                                      |
| `POST /auth/login`    | `{ email, password }`                                                     | `200` `{ user }`; signs in a customer or staff member. Customer login merges a live guest cart, capping each line at 10. |
| `POST /auth/refresh`  | None; refresh cookie and CSRF header required                             | `200` `{ user }`; rotates session cookies. Reuse of a used refresh token revokes its family and returns `401`.           |
| `POST /auth/logout`   | None; CSRF header required                                                | `204`; revokes the refresh family when the refresh token resolves and clears session cookies.                            |
| `GET /auth/me`        | None; access cookie required                                              | `200` `{ user }`.                                                                                                        |

`user` is `{ id, email, firstName, lastName, role }`. Login attempts are limited to five per minute per IP when Redis is available; the sixth returns `429` with `Retry-After`. The limiter fails open when Redis is unavailable.

## Catalog

| Method and path             | Inputs                                                                             | Success                                              |
| --------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `GET /store/categories`     | None                                                                               | `200` `{ items: Category[] }`.                       |
| `GET /store/products`       | Optional `category` slug, `q`, `page` (default 1), `pageSize` (default 12, max 50) | `200` `{ items: Product[], total, page, pageSize }`. |
| `GET /store/products/:slug` | Product slug                                                                       | `200` `Product`; `404` if missing or not active.     |

Only active products are visible. Search matches names and descriptions case-insensitively. `Category` is `{ id, name, slug, description }`, with nullable `description`. `Product` is `{ id, name, slug, description, category, brand, currency, priceFromCents, available, variants }`. The `brand` has `id`, `name`, and `slug`. `priceFromCents` is nullable when there are no variants. A variant is `{ id, sku, name, priceCents, isDefault, available }`. Variant availability is summed across warehouses after subtracting reservations; product availability sums the variants.

## Cart

An authenticated customer uses their own cart. A guest uses an opaque, HttpOnly `cart_token` cookie (30 days). Staff cannot use these endpoints. Cart updates do not reserve inventory.

| Method and path                       | Body                      | Success                                              |
| ------------------------------------- | ------------------------- | ---------------------------------------------------- |
| `GET /store/cart`                     | None                      | `200` `Cart`; initializes guest cookies when needed. |
| `POST /store/cart/items`              | `{ variantId, quantity }` | `200` `Cart`; adds to the existing quantity.         |
| `PATCH /store/cart/items/:variantId`  | `{ quantity }`            | `200` `Cart`; sets the quantity of an existing line. |
| `DELETE /store/cart/items/:variantId` | None                      | `200` `Cart`; repeating a removal is safe.           |

`Cart` is `{ id, currency, items, itemCount, subtotalCents }`. Each item is `{ variantId, productId, productName, slug, variantName, sku, unitPriceCents, quantity, lineTotalCents, available, isAvailable }`. A line must contain 1–10 units. Quantity validation failures return `422`; insufficient stock on a cart write returns `409`.

## Checkout

`POST /store/checkout` requires `Idempotency-Key` (1–128 characters), CSRF, and a customer or guest cart. Guests must supply `email`; staff cannot check out.

- Body: `{ address, shippingMethod, email? }`.
- `address`: required `fullName`, `line1`, `city`, `state`, `postalCode`, and a two-letter uppercase `country`; optional `line2` and `phone`.
- `shippingMethod`: `standard` (500 cents) or `express` (1,500 cents).
- `201`: `{ id, orderNumber, status, paymentStatus, currency, shippingMethod, subtotalCents, shippingCents, totalCents, items, createdAt }`.
- Each item is `{ variantId, productName, sku, unitPriceCents, quantity, totalCents }`.
- Checkout returns `status: "pending"`; simulated payment reports `paid` or `failed`. Prices come from the database. No real payment is taken.

An identical retry with the same key and shopper scope returns the original `201` snapshot, even after the cart has been cleared. Keep the same key and request body when retrying an uncertain result. Use a new key when the address or shipping method changes. A reused key with a different body returns `409`; an empty cart returns `422`. Stock conflicts include `shortSkus` when a line cannot be filled. A line must fit in one warehouse even if aggregate stock would otherwise cover it.

## Customer orders

| Method and path                            | Inputs                                              | Success                                                                             |
| ------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `GET /account/orders`                      | `page` (default 1), `pageSize` (default 20, max 50) | `200` paginated order summaries, scoped to the signed-in customer.                  |
| `GET /account/orders/:orderNumber`         | Order number such as `SM-100245`                    | `200` order detail.                                                                 |
| `POST /account/orders/:orderNumber/cancel` | No body; CSRF required                              | `200` updated order detail. Only `pending` and `confirmed` orders can be cancelled. |

## Staff orders

| Method and path                              | Inputs                                                                | Success                                                                                                          |
| -------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET /admin/orders`                          | Optional `status`, `q`, `page` (default 1); 20 records per page       | `200` paginated order summaries. Search matches order number, customer email, or guest email case-insensitively. |
| `GET /admin/orders/:orderNumber`             | Order number                                                          | `200` order detail.                                                                                              |
| `POST /admin/orders/:orderNumber/transition` | `{ to, reason }`; nonblank reason up to 500 characters; CSRF required | `200` updated order detail.                                                                                      |

An order page is `{ items, total, page, pageSize }`, newest first. Each summary contains `id`, `orderNumber`, `status`, `paymentStatus`, `currency`, `shippingMethod`, `subtotalCents`, `shippingCents`, `totalCents`, `createdAt`, and `updatedAt`. Dates are ISO 8601 strings. `paymentStatus` is `pending`, `paid`, `failed`, `refunded`, or `null` when no payment record exists.

Order detail adds `address`, `items`, and `statusHistory`. `line2`, `phone`, and an item's `variantId` can be `null`. Each history entry contains `{ id, fromStatus, toStatus, reason, createdAt }`. The first `fromStatus` is `null`. Staff detail also includes nullable `guestEmail`; history reasons are redacted as `null` in customer detail.

### Legal transitions

| Current status | Allowed next status       |
| -------------- | ------------------------- |
| `pending`      | `confirmed`, `cancelled`  |
| `confirmed`    | `processing`, `cancelled` |
| `processing`   | `shipped`                 |
| `shipped`      | `delivered`               |
| `delivered`    | `completed`               |
| `completed`    | None                      |
| `cancelled`    | None                      |

An illegal transition returns `409` with `currentStatus` and `allowedTransitions`. Entering `processing` commits the checkout reservation; cancellation releases it. Successful transitions write status history and an audit entry in the same transaction. Cancellation does not issue a refund or change the simulated payment record.
