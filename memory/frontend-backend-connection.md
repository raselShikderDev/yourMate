---
name: frontend-backend-connection
description: Plan to connect frontend to backend API
metadata:
  type: project
---

## Goal

Connect the frontend to the actual backend API instead of using fixture/demo data.

## Current State

- Frontend API files have `// INTEGRATION POINT: replace body with apiClient call` comments
- All feature APIs currently use fixture functions from `Frontend\src\lib\fixtures\*.ts`
- Backend has proper Express API routes connecting to Prisma/PostgreSQL

## Files to Modify

### Frontend API Files (replace fixtures with apiClient):

1. **`Frontend\src\features\cart\api.ts`**
   - `getCart()` → `apiClient.get('/api/v1/store/cart')`
   - `addCartItem()` → `apiClient.post('/api/v1/store/cart/items', input)`
   - `updateCartItem()` → `apiClient.patch('/api/v1/store/cart/items/:variantId', input)`
   - `removeCartItem()` → `apiClient.delete('/api/v1/store/cart/items/:variantId')`

2. **`Frontend\src\features\catalog\api.ts`**
   - `listCategories()` → `apiClient.get('/api/v1/store/categories')`
   - `listProducts()` → `apiClient.get('/api/v1/store/products')`
   - `getProduct()` → `apiClient.get('/api/v1/store/products/:slug')`

### Backend Verification

Backend API is already implemented and functional:
- Cart routes: `GET /api/v1/store/cart`, `POST /api/v1/store/cart/items`, `PATCH /api/v1/store/cart/items/:variantId`, `DELETE /api/v1/store/cart/items/:variantId`
- Catalog routes: `GET /api/v1/store/categories`, `GET /api/v1/store/products`, `GET /api/v1/store/products/:slug`

## Implementation Order

1. Fix cart API fixtures → apiClient calls
2. Fix catalog API fixtures → apiClient calls
3. Verify the integration works end-to-end

## Constraints

- Maintain same return types and shapes
- Keep CSRF token handling via apiClient interceptors
- Preserve existing Redux store structure
- Do not modify backend API routes (they are correct)