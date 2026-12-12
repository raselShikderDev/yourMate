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