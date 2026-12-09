# Complete 3-Tier ShopMate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the existing ShopMate storefront a genuinely connected 3-tier application — fix the three defects that break the real backend↔frontend flow, wire the admin panel to its real API, and surface the realtime feed — establishing a verified working baseline before any net-new feature is added.

**Architecture:** The Express 5 API, Next.js storefront, and Redux client already exist and the transport plumbing (same-origin axios + CSRF + refresh interceptor + Next rewrites proxy) is correct. Three code-level defects and one unwired feature prevent the tiers from actually talking. This plan fixes those in dependency order (checkout → orders → admin → realtime), each behind a test, so every task lands working software on the existing architecture without refactoring.

**Tech Stack:** Bun, Express 5, Prisma/PostgreSQL 16, Redis, Next.js App Router, React 19, Redux Toolkit, axios, Vitest, Zod.

**Spec:** Derived from the 2026-12-09 connectivity/feature audit (this session) plus [docs/KNOWN_LIMITATIONS.md](../../../KNOWN_LIMITATIONS.md). There is no separate design doc; the audit's quoted file:line evidence is the spec of record for Tasks 1–4.

## Global Constraints

- Backend runtime is **Bun**, never npm/node directly (`bun run`, `bun test`, `bunx prisma`).
- Money is stored and transported as **integer cents**; no floating point anywhere.
- All order/payment enums on the wire are **lowercase**; Prisma/Postgres enums are uppercase — translate at the service boundary (existing convention).
- Auth is **httpOnly JWT access cookie (15 min)** + rotating refresh cookie + readable `csrf_token`; every unsafe request must carry the CSRF header via the existing interceptor.
- The API client enforces strict same-origin `/api/v1/...` paths — no absolute URLs from the browser.
- Frontend services unwrap responses with `.then((res) => res.data)`; slices consume the DTO directly.
- Guest cart merges into the customer cart on login; staff login leaves the guest cart untouched.
- Preserve the existing file/module layout and conventions; make the smallest correct change per task.
- Do **not** push or commit with an AI co-author trailer; commits attribute to the user.

## Review Focus

- **Checkout with a fresh idempotency key returns 201, not 400.** A shopper submits a valid address + `Idempotency-Key` header; expect success and one order. (Pinned by Task 1 test.)
- **Replaying checkout with the same key returns the same order, no duplicate.** Same key + same body twice; expect identical `orderNumber`, one order in DB. (Task 1 test.)
- **Customer order history renders real orders.** A customer with orders loads `/account/orders` and sees `items[]` populated, not `undefined`. (Task 2 test.)
- **Admin panel shows backend orders, not fixtures.** Staff opens `/admin/orders` and the row count matches the DB, changing on a transition. (Task 3 test.)
- **CSRF is present on every admin/order mutation.** A transition or cancel without the CSRF cookie/header is rejected 403; the client interceptor supplies it. (Task 2/3 tests.)
- **Realtime subscriber reconnects after a dropped connection.** `EventSource` `onerror` then reconnect resumes receiving events. (Task 4 test.)

---

## Phase 1 — Restore a real 3-tier flow (this plan)

### Task 1: Fix checkout idempotency — send key as header

**Files:**
- Modify: `Frontend/src/features/checkout/api.ts`
- Test: `Frontend/tests/features/checkout/api.test.ts` (create alongside existing checkout tests if present under `Frontend/tests`)

**Interfaces:**
- Consumes: `apiClient` from `../../lib/api/client`; `CheckoutInput`, `CheckoutResponse` from `./types`.
- Produces: `placeOrder(input: CheckoutInput, idempotencyKey: string): Promise<CheckoutResponse>` — now sends the key in the `Idempotency-Key` request header and posts only `{ input }` as the body. Backend contract: `req.get("Idempotency-Key")` (see `Backend/src/modules/checkout/routes.ts:30`), body validated by `checkoutSchema` (`{ address, shippingMethod, email? }`).

- [ ] **Step 1: Write the failing test**

```ts
// asserts placeOrder puts the key in the header and keeps it out of the body
it("sends the idempotency key as a header", async () => {
  const send = vi.spyOn(apiClient, "post").mockResolvedValue({ data: orderStub });
  await placeOrder(checkoutInputStub, "test-key-123");
  expect(send).toHaveBeenCalledWith(
    "/store/checkout",
    { input: checkoutInputStub },           // body has NO idempotencyKey
    expect.objectContaining({ headers: { "Idempotency-Key": "test-key-123" } }),
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd Frontend && bun test tests/features/checkout/api.test.ts`
Expected: FAIL — body currently contains `idempotencyKey` and no third (config) argument is passed.

- [ ] **Step 3: Implement in `Frontend/src/features/checkout/api.ts`**

Change the `placeOrder` body to:

```ts
return apiClient
  .post("/store/checkout", { input }, { headers: { "Idempotency-Key": idempotencyKey } })
  .then((res) => res.data);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd Frontend && bun test tests/features/checkout/api.test.ts`
Expected: PASS

- [ ] **Step 5: Run the full frontend suite for regressions**

Run: `cd Frontend && bun test`
Expected: all PASS (checkout slice/pages unchanged — they already pass the key positionally).

- [ ] **Step 6: Commit**

```bash
git add Frontend/src/features/checkout/api.ts Frontend/tests/features/checkout/api.test.ts
git commit -m "fix: send checkout idempotency key as Idempotency-Key header"
```

---

### Task 2: Fix customer orders — unwrap `.data`

**Files:**
- Modify: `Frontend/src/features/orders/api.ts`
- Test: `Frontend/tests/features/orders/api.test.ts`

**Interfaces:**
- Consumes: `apiClient`; `CustomerOrderQuery`, `OrderDetailDto`, `OrderPageDto` from `./types`.
- Produces: `listCustomerOrders(query?): Promise<OrderPageDto>`, `getCustomerOrder(orderNumber): Promise<OrderDetailDto>`, `cancelCustomerOrder(orderNumber): Promise<OrderDetailDto>` — each now resolves to `res.data`, matching the cart/catalog pattern. Backend contract: `/api/v1/account/orders`, `/api/v1/account/orders/:orderNumber`, `/api/v1/account/orders/:orderNumber/cancel`.

- [ ] **Step 1: Write the failing test**

```ts
it("returns the response data, not the axios response", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: orderPageStub });
  const result = await listCustomerOrders();
  expect(result).toEqual(orderPageStub);   // would currently be the whole axios response
  expect(result.items).toBeDefined();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd Frontend && bun test tests/features/orders/api.test.ts`
Expected: FAIL — `result` is the axios response object, `result.items` undefined.

- [ ] **Step 3: Implement in `Frontend/src/features/orders/api.ts`**

Append `.then((res) => res.data)` to all three functions (`listCustomerOrders`, `getCustomerOrder`, `cancelCustomerOrder`).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd Frontend && bun test tests/features/orders/api.test.ts`
Expected: PASS

- [ ] **Step 5: Run full suite**

Run: `cd Frontend && bun test`
Expected: all PASS; orders slice now receives a real `OrderPageDto`/`OrderDetailDto`.

- [ ] **Step 6: Commit**

```bash
git add Frontend/src/features/orders/api.ts Frontend/tests/features/orders/api.test.ts
git commit -m "fix: unwrap response data in customer orders API"
```

---

### Task 3: Wire the admin panel to the real orders API

**Files:**
- Modify: `Frontend/src/features/admin/api.ts`
- Test: `Frontend/tests/features/admin/api.test.ts`

**Interfaces:**
- Consumes: `apiClient`; `StaffOrderQuery`, `StaffOrderDetailDto`, `StaffOrderPageDto`, `OrderTransitionInput` from `./types`.
- Produces: `listStaffOrders(query?): Promise<StaffOrderPageDto>`, `getStaffOrder(orderNumber): Promise<StaffOrderDetailDto>`, `transitionStaffOrder(orderNumber, input): Promise<StaffOrderDetailDto>` — replacing the fixture implementations. Backend contract: `GET /api/v1/admin/orders`, `GET /api/v1/admin/orders/:orderNumber`, `POST /api/v1/admin/orders/:orderNumber/transition` (mounted behind `requireAuth + requireStaff + requireCsrf` in `Backend/src/app.ts:63-64`). CSRF header is injected automatically by the client interceptor for this POST.

- [ ] **Step 1: Write the failing test**

```ts
it("lists staff orders from the API, not fixtures", async () => {
  const send = vi.spyOn(apiClient, "get").mockResolvedValue({ data: staffPageStub });
  const result = await listStaffOrders({ status: "pending", page: 1 });
  expect(send).toHaveBeenCalledWith("/admin/orders", expect.objectContaining({ params: { status: "pending", page: 1 } }));
  expect(result).toEqual(staffPageStub);
});

it("posts a transition to the staff endpoint", async () => {
  const send = vi.spyOn(apiClient, "post").mockResolvedValue({ data: staffDetailStub });
  await transitionStaffOrder("SM-1", { to: "confirmed", reason: "ok" });
  expect(send).toHaveBeenCalledWith("/admin/orders/SM-1/transition", { to: "confirmed", reason: "ok" });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd Frontend && bun test tests/features/admin/api.test.ts`
Expected: FAIL — current implementation calls fixtures and never touches `apiClient`.

- [ ] **Step 3: Implement in `Frontend/src/features/admin/api.ts`**

Replace the three bodies with `apiClient` calls mirroring `orders/api.ts` (unwrap `.data`); `listStaffOrders` passes `query` as `params`, `transitionStaffOrder` posts `input` to `/admin/orders/${orderNumber}/transition`. Remove the fixture imports and `fixtureDelay`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd Frontend && bun test tests/features/admin/api.test.ts`
Expected: PASS

- [ ] **Step 5: Confirm no fixture usage remains in features**

Run: `grep -rn "fixtures" Frontend/src/features`
Expected: no matches.

- [ ] **Step 6: Run full suite, commit**

Run: `cd Frontend && bun test` → all PASS.

```bash
git add Frontend/src/features/admin/api.ts Frontend/tests/features/admin/api.test.ts
git commit -m "feat: connect admin order management to the staff orders API"
```

---

### Task 4: Add a frontend subscriber for the realtime feed

**Files:**
- Create: `Frontend/src/features/live-events/api.ts`
- Create: `Frontend/src/features/live-events/slice.ts`
- Create: `Frontend/src/features/live-events/types.ts`
- Modify: `Frontend/src/store/index.ts` (register reducer), `Frontend/src/app/providers.tsx` (mount subscriber)
- Surface: one small read-only feed on the storefront (e.g. `/products` sidebar or home) — a single component in `Frontend/src/components/storefront/`
- Test: `Frontend/tests/features/live-events/slice.test.ts`

**Interfaces:**
- Consumes: `apiClient` for `GET /api/v1/store/live-events/live` (returns `{ token | seal }` sealed live query per `Backend/src/modules/live-events/routes.ts`) and `POST /api/v1/store/live-events`. Neon Realtime client (`@neon/realtime`, already a dependency per CLAUDE.md) `subscribe(...)` / `awaitTxId(txid)`.
- Produces: `sealLiveEvents(): Promise<{ token: string }>`, a `LiveEventDto { id, message, createdAt }`, Redux state `{ events: LiveEventDto[], connected: boolean }`, actions `eventReceived`, `connectionChanged`, and a `subscribeLiveEvents()` thunk that opens the subscription and reconnects on drop. Backend insert returns `{ kind: "committed", txid, event }`.

- [ ] **Step 1: Write the failing test**

```ts
it("appends a committed event to state", () => {
  const next = reducer(undefined, eventReceived({ id: "e1", message: "hi", createdAt: "2026-01-01T00:00:00Z" }));
  expect(next.events).toHaveLength(1);
  expect(next.events[0].message).toBe("hi");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd Frontend && bun test tests/features/live-events/slice.test.ts`
Expected: FAIL — slice/types do not exist.

- [ ] **Step 3: Implement types, slice, and api**

Define `LiveEventDto`, a `liveEvents` slice with `events` + `connected` and the three actions, and `sealLiveEvents()` hitting `GET /store/live-events/live`. Wire the Neon Realtime subscription in a thunk so `POST`-inserted rows append via `eventReceived` and `awaitTxId` confirms sync; set `connected` false on error and retry.

- [ ] **Step 4: Register the reducer and mount the subscriber**

Add `liveEvents` to `store/index.ts`; open the subscription once in `app/providers.tsx` (client component); render `events` in a small storefront feed component.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd Frontend && bun test tests/features/live-events/slice.test.ts`
Expected: PASS

- [ ] **Step 6: Run full suite, commit**

Run: `cd Frontend && bun test` → all PASS.

```bash
git add Frontend/src/features/live-events Frontend/src/store/index.ts Frontend/src/app/providers.tsx Frontend/src/components/storefront Frontend/tests/features/live-events
git commit -m "feat: subscribe storefront to Neon Realtime live events"
```

---

## Phase 2 — Net-new features to reach full parity (separate plans)

Each item below is an **independent subsystem** that deserves its own plan (schema migration → backend module → API → frontend) and is intentionally *not* detailed here. They build on the Phase 1 baseline.

| # | Feature | Notes / existing hooks |
|---|---|---|
| 1 | **Real payments** (Stripe/PayPal) | `PaymentRecord` model exists (`provider`, `transactionId`); replace the simulated provider in `checkout/service.ts` with a gateway client + webhook to confirm payment |
| 2 | **Tax calculation** | Add tax at checkout totals; `totalCents` currently excludes tax |
| 3 | **Coupons / discounts** | New `Coupon` model + checkout line adjustment + admin CRUD |
| 4 | **Returns & refunds** | Extend order state machine beyond cancel; `PaymentStatus.REFUNDED` enum exists |
| 5 | **Product reviews** | New `Review` model + catalog read path + storefront UI |
| 6 | **Support tickets** | New module + customer/staff threads |
| 7 | **Real email** (order confirmations) | Transactional email on checkout + status transitions |
| 8 | **MFA** | Extend `auth` module + `User` model |

**Sequencing recommendation:** 1 (payments) first — highest user value and it exercises the checkout idempotency path Task 1 just fixed — then 4 (refunds) which depends on a real payment provider, then 2–3 (tax, coupons) which modify the same checkout totals, then 5–8.

---

## Verification (whole plan)

- Backend: `cd Backend && bun test` (unit) and, with Docker available, `bun run test:integration:isolated` for checkout/orders/admin integration suites.
- Frontend: `cd Frontend && bun test`.
- Manual browser pass: register → browse → add to cart → checkout (expect 201 + one order) → view order in `/account/orders` (populated) → staff login → `/admin/orders` (matches DB) → transition an order.
