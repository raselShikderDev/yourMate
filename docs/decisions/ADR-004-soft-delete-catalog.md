# ADR-004: Soft-delete the catalog, ledger the inventory

## Status
Accepted

## Date
2026-12-11

## Context
Orders reference products and variants. Inventory changes for many reasons —
checkout reservation, cancellation, confirmation, manual restock, corrections.
We needed to guarantee that (a) history stays interpretable after a product is
removed from sale, and (b) every stock change is explainable after the fact.

## Decision

**Products are archived, never hard-deleted.** A product moves through
`DRAFT → ACTIVE → ARCHIVED`. Archiving hides it from the public storefront but
keeps the row, so an `OrderItem` snapshot and any past order still resolve to a
real product.

**Inventory changes are a ledger, never a bare update.** Every stock change
writes an `InventoryMovement` row (`RESERVE`, `RELEASE`, `COMMIT`, `RESTOCK`,
`ADJUSTMENT`) alongside the `InventoryLevel` update, inside the same
transaction. Checkout reserves stock under row locks so two buyers cannot
oversell the same unit; confirmation commits the reservation and cancellation
releases it. Admin adjustments write a movement and an audit row.

## Alternatives Considered

### Hard-delete products
- Pros: Simpler; no archive concept.
- Cons: Past orders would reference rows that no longer exist, or would need
  bulky denormalized snapshots on every order item to stay readable.
- Rejected: Breaks order history and reporting.

### Update `onHand` in place with no movement record
- Pros: Least code.
- Cons: A stock discrepancy would be unexplainable — no way to answer "why does
  this SKU show 3 when we expected 7?"
- Rejected: Silent stock drift is exactly the failure this is meant to prevent.

### Event sourcing for inventory
- Pros: Full replay and audit by construction.
- Cons: Heavy machinery (replay, snapshots, projection) for a single retailer
  whose movements are low-volume and already captured by the movement ledger.
- Rejected: The ledger gives the auditability without the event-sourcing
  operational cost.

## Consequences
- Order history remains readable indefinitely; archived products stay out of the
  storefront but reachable in the admin.
- Stock levels are fully reconstructible from the movement ledger, and every
  manual adjustment is attributed to an actor in the audit log.
- Writers must follow a fixed row-lock ordering (`variantId`, `warehouseId`) to
  avoid deadlocks; this is centralized in the inventory repository.
- Archiving is reversible (set status back), unlike a delete.
