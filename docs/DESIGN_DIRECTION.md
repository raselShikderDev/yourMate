# Design Direction — ShopMate Storefront, Customer & Admin Redesign

## Style Summary (5 bullets)
1. **Clean, calm, trustworthy single-retailer store.** Product photography leads; generous whitespace; mobile-first.
2. **Flat colour with one accent.** Warm neutral base (`#fafafa`-range surfaces) with a single deep warm accent; no gradients, no 3D/WebGL, no heavy scroll animation.
3. **Product-card anatomy from Apple/Allbirds.** 1:1 square product imagery, title + price below image, consistent status badges.
4. **Rounded (not pill, not square) corners.** Buttons and cards use a moderate radius for a friendly but professional feel; admin is denser than the storefront.
5. **WCAG 2.2 AA throughout.** 4.5:1 body contrast, 3:1 large text, visible focus rings, one `h1` per page, no horizontal scroll at 1440/1024/768/390px.

## Three Patterns Adopted (with reason)
1. **Product-card anatomy (Apple/Allbirds):** 1:1 square image, title/price below, badge top-corner. *Reason:* clear scanning pattern for shoppers comparing products; calm and consistent.
2. **One warm accent colour with a neutral base (Allbirds):** warm off-white backgrounds, deep warm accent for primary actions. *Reason:* trustworthy, approachable single-retailer feel; avoids the generic purple "AI aesthetic" currently in the app.
3. **Breadcrumb navigation (Allbirds):** visible path on product/order detail pages. *Reason:* reduces cognitive load and orients the user within the catalog/account.

## Three Patterns Deliberately Avoided (with reason)
1. **Indigo/purple primary (`#4f46e5`, the current app colour):** the generic AI-aesthetic default. *Reason:* it reads as templated; a warm brand accent distinguishes ShopMate.
2. **Excessive gradients / 3D / WebGL scroll animation (Apple-style flash):** heavy motion competes with product photography and hurts performance on low-end devices. *Reason:* style target is calm and flat.
3. **Square-corner-everything + uppercase-heavy CTAs (Everlane style):** too severe for a warm storefront and harder to scan. *Reason:* a moderate radius is friendlier for a retail store while staying professional.

## Design Tokens (the whole app)

### Colours
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#fafafa` | `#111113` | Page background (neutral base) |
| `--surface` | `#ffffff` | `#1c1c21` | Cards, panels |
| `--border` | `#e4e4e7` | `#3f3f46` | Borders, dividers |
| `--text` | `#18181b` | `#f4f4f5` | Primary text |
| `--muted` | `#52525b` | `#b4b4bf` | Secondary text |
| `--primary` | `#8a1c3c` (deep warm berry) | `#e08fa5` | Accent / primary buttons |
| `--primary-hover` | `#6f1830` | `#e8a7b8` | Primary hover |
| `--primary-fg` | `#ffffff` | `#2a0a12` | Text on primary |
| `--accent` | `#f7e6ea` | `#2d1a20` | Subtle accent bg |
| `--accent-fg` | `#6f1830` | `#f2c7d2` | Text on accent bg |
| `--destructive` | `#b91c1c` | `#fca5a5` | Danger |
| `--ring` | `#8a1c3c` | `#e08fa5` | Focus ring |

**Status colour map (shared across all portals):** pending=warning(amber), confirmed=accent, processing=accent, shipped=accent, delivered=positive(green), completed=positive, cancelled=negative(red), refunded=negative.

### Type scale
- Display/H1: 48px (content) — 60px (marketing hero), weight 600
- H2: 30px, weight 600
- H3: 20px, weight 600
- Body: 16px, weight 400
- Small: 14px, weight 400
- Caption/label: 12px, weight 500

### Spacing scale
4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Section padding 24px mobile → 48px desktop. Card padding 16–24px. Gap 12–24px.

### Radius
- `--radius-sm`: 8px (buttons, inputs)
- `--radius-md`: 12px (small cards, badges)
- `--radius-lg`: 16px (cards, panels, modals)

### Shadow levels
- `--shadow-sm`: subtle card shadow (0 1px 2px rgb(0 0 0 / 4%), 0 2px 8px rgb(0 0 0 / 4%))
- `--shadow-md`: modal / dropdown (0 8px 24px rgb(0 0 0 / 8%))

### Breakpoints
- `sm`: 640px, `md`: 768px, `lg`: 1024px, `xl`: 1280px, `2xl`: 1440px

### Fonts
- Sans: Inter (body, UI)
- Display: existing serif display for headings is optional; keep the current brand serif for marketing hero if it reads well, otherwise use Inter with tight tracking.

## One design system, three portals
- **Shopper/storefront:** generous whitespace, large hero, 4-col product grid on desktop, 1-col mobile.
- **Customer:** same tokens, cards with 16px radius, denser than storefront but airy.
- **Admin:** same tokens but **denser** — smaller paddings (12–16px), tighter tables, 12px labels, sidebar navigation.

## Responsive rules
- Mobile (≤640px): 1-column, stacked, nav collapses to a menu; buttons ≥44px tall.
- Tablet (640–1024px): 2-column grid.
- Desktop (≥1024px): 3–4 column grid, sidebar nav for account/admin.
- Large (≥1440px): 4-column catalog, generous hero.

## Implementation notes
- Use shadcn/ui as the base; restyle to the tokens above.
- Add a mobile navigation menu (hamburger) for the storefront at <640px.
- Add a custom 404 page (replace Next.js default).
- Replace the indigo primary with the warm berry accent across all portals.
- Keep every route, link, field name, and action working. No functionality removed.
- No "Lorem ipsum"/"Acme" copy.
- Demo login buttons keep their behaviour and placement.

## Reference basis
Synthesized from `docs/design-references/NOTES.md` (Apple, Allbirds, Everlane) and the Phase 0b audit. Muji was blocked (403) and contributed no data.
