# Reference Site Notes — ShopMate Design Direction

## Apple.com/shop (loaded)
- **Home:** Page bg `rgb(245,245,247)` (light grey). H1 "Store" 80px/600 (weight semibold), colour `rgb(129,8,49)` (deep red/maroon accent). Nav height 44px. Product links 24px/600. Body 17px/400, text `rgb(29,29,31)`.
- **Grid/spacing:** Generous whitespace; content max-width ~1425px with padding. Cards in columns with clear gutters.
- **Product card:** 1:1 square product images (169px), title/price below image. Small 12px colour-swatch dots (12×12).
- **Product detail:** H1 "Buy MacBook Pro" 48px/600, price 17px/400, hero image ratio ~1.56 (859×~550), swatches 12×12.
- **Button style:** Not rounded (0px radius) in nav; primary CTA typically filled with accent. Uppercase not used; sentence case.
- **Motion:** Subtle; page transitions and hover states only.
- **Adopt:** Product-photography-led cards, one clear accent colour, generous whitespace, clear type hierarchy (h1 large + semibold).
- **Avoid:** Complex multi-level mega-menu for a small store; heavy animation.

## Muji.com (blocked)
- **Status:** 403 "Page Not Found" on `/us/` and `/us/shop/`. Bot challenge. No data collected.
- **Rule followed:** Do not work around blocks. Recorded and moved on.

## Allbirds.com (loaded)
- **Home:** Page bg `rgb(236,233,226)` (warm off-white / sand). H1 "Gifts they'll actually wear." 24px/400, white on image. Nav labels 12px/500. Buttons: pill (border-radius ≈ 2.2e7px = fully rounded), 12px/500 white text, padding 8px 16px.
- **Grid/spacing:** Warm neutral base, generous spacing, rounded elements throughout.
- **Product card:** 1:1 square images (313px), card layout with name/price, minimal copy. Category label 12px/500.
- **Product detail:** Breadcrumb nav (12px/400 grey `rgb(87,87,87)`), hero image, thumbnails.
- **Button style:** Fully rounded (pill), small 12px/500 labels, subtle. Friendly, approachable.
- **Motion:** Subtle; hover/fade.
- **Adopt:** Pill/rounded buttons, warm neutral palette, breadcrumb navigation, 1:1 product imagery.
- **Avoid:** Overly rounded everything (keep radius hierarchy), heavy gradients.

## Everlane.com (loaded)
- **Home:** Page bg pure white `rgb(255,255,255)`, black text `rgb(0,0,0)`/`rgb(18,18,18)`. Header 40px, padding 0 16px. CTA "CONTINUE TO CHECKOUT" black bg `rgb(38,38,38)`, white text, square corners (radius 0), padding 16px 30px.
- **Product card:** 0.80 aspect ratio (4:5 portrait), w=345px. Minimal, high-contrast, editorial.
- **Button style:** Square corners (radius 0), black filled, uppercase text (14px/400). Stark minimalism.
- **Adopt:** Editorial product imagery, strong typography, high-contrast minimal layout.
- **Avoid:** Square-corner everything (too severe for a warm storefront); uppercase-heavy CTAs.

## Cross-reference synthesis for ShopMate (single-retailer store)
- **Spacing:** Apple generous; Allbirds generous; Everlane tighter. → ShopMate: generous (Apple/Allbirds lead).
- **Product imagery:** Apple/Allbirds 1:1 square; Everlane 0.8 portrait. → ShopMate: 1:1 for product cards (calm, consistent).
- **Accent colour:** Apple deep red `rgb(129,8,49)`; Allbirds warm sand; Everlane black/white. → ShopMate: deep warm accent, warm neutral base.
- **Buttons:** Apple rounded; Allbirds pill; Everlane square. → ShopMate: rounded (not full pill, not square) for primary; subtle secondary.
- **Typography:** Body 16-17px; h1 60-80px (marketing) but 24-48px for content pages. → ShopMate: h1 ~36-48px content, ~60px marketing hero; body 16px.
- **Type weight:** Apple uses 600 semibold for headings; Allbirds 400 regular; Everlane 400. → ShopMate: 600 for headings, 400 body (Apple/Allbirds blend).
