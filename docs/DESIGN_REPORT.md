# Design Report — ShopMate Storefront, Customer & Admin Redesign

## Status: IN PROGRESS — Remote database, read-only mode

## Phase 0: Reference site visits (COMPLETE)

Reference sites visited with Playwright at 1440px:

| Site | Status | Screenshots captured |
|------|--------|---------------------|
| Apple.com/shop | ✅ Loaded | home, products, product detail, cart |
| Muji.com | ❌ Blocked (403 bot challenge) | none |
| Allbirds.com | ✅ Loaded | home, products, product detail, cart |
| Everlane.com | ✅ Loaded | home, products, product detail, cart |

Muji blocked the automated browser with HTTP 403 on both `/us/` and `/us/shop/`.
Per DESIGN_AUTONOMOUS.md, blocks are recorded and not worked around. Full notes
in `docs/design-references/NOTES.md`.

### Key observations
- **Apple:** 1:1 product images, deep-red accent `rgb(129,8,49)`, generous spacing, semibold headings (600).
- **Allbirds:** Warm off-white bg `rgb(236,233,226)`, pill buttons, 1:1 images, breadcrumbs.
- **Everlane:** Pure white, black text, square corners, 0.8 portrait product images, black filled CTAs.

## Phase 0b: Audit the running app (COMPLETE)

Audited as shopper (signed out), customer, staff, and admin using the demo
buttons. Screenshots in `docs/screenshots/<role>/`.

### Shopper (signed out) — 1440px and 390px
| Page | Status | Notes |
|------|--------|-------|
| Home `/` | ✅ | H1 60px/400, hero + "Find your next favorite" section. No horizontal overflow at 390px. No hamburger menu at mobile — nav links stay visible. |
| Products `/products` | ✅ | H1 "Everyday essentials", search input (radius 16px), category select. No images detected in initial render (lazy). |
| Product detail `/products/angle-wall-light` | ✅ | H1 36px, "Add to cart" button is **indigo `rgb(79,70,229)`** (AI-aesthetic primary). |
| Cart `/cart` | ✅ | Empty state. No horizontal overflow. |
| Login `/login` | ✅ | Demo modal: Admin, Customer, Staff roles. |
| Register `/register` | ✅ | Form. |
| 404 `/nonexistent-page` | ⚠️ | **Default Next.js 404** (not designed). Needs a custom 404. |

### Customer (demo customer button) — 1440px and 390px
| Page | Status | Notes |
|------|--------|-------|
| Account `/account` | ✅ | "Hello, Alex." H1 60px, cards radius 16px padding 24px. Order SM-100252 pending. No overflow at 390px. |
| Orders `/account/orders` | ✅ | Order list with status badges. |
| Order detail `/account/orders/SM-100252` | ✅ | Real order data. |
| Tickets `/account/tickets` | ✅ | Ticket list/empty state. |

### Staff (demo staff button) — 1440px
| Page | Status | Notes |
|------|--------|-------|
| Orders `/admin/orders` | ✅ | **Fixed pre-existing crash** (`applySearch` undefined). Now 8 orders, search, filter, pagination. |
| Tickets `/admin/tickets` | ✅ | Staff nav limited to Orders + Tickets. |

### Admin (demo admin button) — 1440px
| Page | Status | Notes |
|------|--------|-------|
| Orders `/admin/orders` | ✅ | Full admin nav (Orders, Tickets, Products, Categories, Coupons, Customers, Reports, Settings, Audit log). |
| Products `/admin/products` | ✅ | Product table. |
| Customers `/admin/customers` | ✅ | Customer list. |
| Catalog `/admin/catalog` | ✅ | Categories + brands. |
| Reports `/admin/reports` | ✅ | Reports dashboard. |
| Coupons `/admin/coupons` | ✅ | Coupon list. |
| Audit log `/admin/audit-log` | ✅ | Audit entries. |
| Settings `/admin/settings` | ✅ | Settings form. |
| Team `/admin/team` | ✅ | Correct permission guard: "This area is restricted to Super Admins" (Admin role lacks team access). 403 on `/api/v1/admin/team/users` is expected. |

### Current state & main problems (from audit)
1. **Primary colour is indigo `rgb(79,70,229)`** — the generic "AI aesthetic". Needs a brand accent.
2. **404 page is Next.js default** — no design, needs a custom page.
3. **No mobile hamburger menu** at 390px — nav links remain visible; needs a proper mobile nav.
4. **Product images lazy-load** — grid renders without images initially; ensure skeletons/stable layout.
5. **`/admin/team` is Super-Admin-only** — the Admin demo role correctly gets a restricted alert. Not a bug.
6. **Console errors:** the admin `/admin/team` 403 is expected (permission guard). No other console errors on audited pages.

### State coverage (read-only constraint)
- Empty cart: ✅ present (shopper, signed out).
- Low-stock product: **not reproduced** (would require inventory write).
- Each order status: pending/confirmed/completed/refunded ✅ present in admin data; others **not reproduced**.
- Empty orders list / admin table with no rows: **not reproduced** (requires write/delete).
- Open support ticket / return in progress: **not reproduced** (requires write).
- Product with no image: **not reproduced**.

## Phase 1: Design direction (COMPLETE)

Synthesized into `docs/DESIGN_DIRECTION.md` from `docs/design-references/NOTES.md`
and the Phase 0b audit.

- **Style summary (5 bullets):** clean/calm/trustworthy single-retailer; flat colour with one warm accent; product-photography-led 1:1 cards; moderate rounded corners (admin denser); WCAG 2.2 AA.
- **Adopted patterns:** product-card anatomy (Apple/Allbirds); one warm accent + neutral base (Allbirds); breadcrumbs (Allbirds).
- **Avoided patterns:** indigo/purple primary (current); gradients/3D/WebGL; square-corner + uppercase CTAs (Everlane).
- **Tokens defined:** colours (warm berry accent `#8a1c3c` replacing indigo), type scale, spacing (4px base), radius (8/12/16), shadows, breakpoints, shared status map.
- **Replaced the indigo primary `#4f46e5` with a warm berry accent** to remove the AI-aesthetic default.

## Phase 2: Design system + storefront pages (IN PROGRESS)

### Design tokens (globals.css)
- Primary `#4f46e5` (indigo) → `#8a1c3c` (warm berry); hover `#6f1830`; light/dark variants.
- Radius `0.75rem` → `0.625rem` (10px) with a 8/10/14/18px scale (moderate, not full-pill).
- Warm neutral base: `--bg #fafafa`, `--surface #ffffff`, border `#e4e4e7`.
- Dark mode tokens mirrored.

### New shadcn-style UI components (components/ui/)
Created `button.tsx` (variants: default/secondary/ghost/destructive/outline/link, sizes), `card.tsx` (Card/Header/Title/Description/Content/Footer), `badge.tsx` (shared tone map), `input.tsx`, `label.tsx`, `select.tsx`, `table.tsx` (responsive, mobile card layout). Added `lib/utils.ts` (`cn`).

### Shared components restyled
- `empty-state.tsx`: action buttons `rounded-full` → `rounded-md`; removed translate-y hover (subtle).
- `status-badge.tsx`: now delegates to the new `Badge` (shared tone map).
- `skeletons.tsx`: `rounded-2xl` → consistent radius.

### Storefront pages restyled
- `storefront-header.tsx`: **added mobile hamburger menu** (was missing); desktop nav unchanged; buttons to moderate radius.
- `(shop)/page.tsx`: added **3-item trust strip** (free shipping, easy returns, secure checkout); hero image `rounded-3xl` → `rounded-2xl`.
- `(shop)/products/page.tsx`: product grid uses **skeleton** while loading (was text); inputs `rounded-xl` → `rounded-md`.
- `(shop)/products/[slug]/page.tsx`: added **breadcrumbs**; product image 4:3 → **1:1** (aspect-square); radius to moderate.
- `(shop)/cart/page.tsx`: cart cards/summary `rounded-2xl`/`rounded-xl` → `rounded-lg`/`rounded-md`.

### Verified in browser (Playwright)
- Home: primary button `rgb(138,28,60)`, 10px radius, 3-item trust strip, no horizontal overflow at 1440px.
- Products: mobile **hamburger** present + opens/closes; no horizontal overflow at 390px.
- Product detail: breadcrumbs "Home / Products / Angle Wall Light", 1:1 image, berry primary, no overflow at 1440px.
- `tsc --noEmit` passes (no type errors).

## Native Dialog Inventory (Phase X)

Every `alert()`, `confirm()`, and `prompt()` in `Frontend/src` must be replaced with a designed, accessible modal. Below is the inventory of native dialogs found. No code changes will be made until this is fully documented.

| File | Line | Current Call | Dialog Purpose | Replacement Plan |
|------|------|----------------|----------------|------------------|
| `Frontend/src/app/admin/catalog/page.tsx` | 101 | `window.prompt("Rename category", current)` | Rename a product category | Form dialog with input, validation |
| `Frontend/src/app/admin/catalog/page.tsx` | 123 | `window.prompt("Rename brand", current)` | Rename a product brand | Form dialog with input, validation |
| `Frontend/src/app/admin/coupons/page.tsx` | 119 | `window.confirm(`Delete coupon ${coupon.code}? ...`)` | Delete a coupon | Confirm dialog (danger tone) |
| `Frontend/src/app/admin/customers/page.tsx` | 45 | `window.confirm(`Suspend/Reinstate ${user.email}?` ...)` | Suspend/reinstate a customer | Confirm dialog (danger tone for suspend) |
| `Frontend/src/app/admin/orders/[orderNumber]/page.tsx` | 46 | `window.prompt(`... reason for status change ...`)` | Add a status change reason | Form dialog with textarea, validation |
| `Frontend/src/app/admin/products/[id]/page.tsx` | 225 | `window.confirm("Archive this product? ...")` | Archive a product | Confirm dialog (danger tone) |

**Next steps for Phase X:**
1. Build the modal system (confirm/form dialogs) using shadcn/ui components if available.
2. Replace each call with the appropriate modal type.
3. Verify with Playwright (without triggering destructive actions).
4. Report zero native dialogs remaining or list exceptions.