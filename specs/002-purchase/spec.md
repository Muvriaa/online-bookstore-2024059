# Feature Specification: Purchase

Created: 2026-11-29
Status: Specification approved 2026-11-29 — implementation not started

## User Scenarios & Testing

### Story 1 — Purchase books atomically (P1)
As a customer, I want all requested books purchased together,
without a partial order or incorrect stock.

Acceptance scenarios:
- A valid purchase creates one order, all order_items,
  stock decrements, a successful idempotency result, and
  one pending order event in a single atomic transaction.
- A missing customer/book, invalid quantity, or insufficient
  stock rejects the entire purchase without persistent effects.
- Failure recording any transaction component rolls back all
  components, including stock, idempotency, and the event.
- The receipt preserves purchased quantities and price snapshots
  even when the catalog later changes.

### Story 2 — Handle competition and retries safely (P1)
As a customer, I want retries and concurrent purchases to avoid
duplicate orders and overselling.

Acceptance scenarios:
- Two different-key purchases competing for the last copy cannot
  both succeed; after contention resolves, one succeeds and the
  other receives insufficient stock.
- Repeating a successful key with an equivalent request returns
  the original receipt without further stock changes or events.
- Concurrent equivalent same-key requests create at most one
  order; competitors receive its result or a retryable outcome.
- Reusing a committed key with different purchase contents
  produces a conflict, including under concurrent submission.
- Retrying after a lost success response recovers the original
  order rather than creating another purchase.
- Rolled-back attempts leave no permanent in-progress blocker.

### Story 3 — Preserve a durable Core A order event (P1)
As a store operator, I want each purchase recorded for future
processing without introducing event delivery yet.

Acceptance scenarios:
- Each committed order has exactly one durable pending event.
- Rejected or rolled-back purchases produce no order event.
- Restart and request replay preserve the original event
  without duplication.
- No queue publication, dispatch, consumer processing, or
  delivered-state transition occurs.

### Edge Cases
- Empty baskets, duplicate book lines, malformed identities,
  invalid quantities, missing keys, and total overflow.
- Zero-priced books, zero stock, and exact-stock purchases.
- Overlapping multi-book purchases and simultaneous same-key
  requests with equal or different contents.
- Failure before commit versus an unknown commit outcome.
- Replays after catalog edits or book deletion.

## Requirements

### Functional Requirements

- FR-001: Accept a customer identity, a nonempty collection of
  book identities and quantities, and an idempotency key.
  Customer provisioning and validation follow approved decision Q1.
- FR-002: Determine prices from the catalog, not caller input.
  Preserve item snapshots and calculate exact totals without
  rounding or overflow.
- FR-003: Commit order, items, stock, successful idempotency
  result, and pending event atomically. Report success only
  after commit.
- FR-004: Reject the whole purchase if any line cannot be
  fulfilled. No partial fulfillment is included.
- FR-005: Prevent negative stock, overselling, duplicate stock
  deductions, and stale overwrites under concurrent operations.
- FR-006: Return a stable receipt containing order/customer
  identities, creation time, item snapshots, and total.
- FR-007: Apply approved decision Q2's idempotency policy. Successful equivalent
  replay returns the original receipt without revalidating
  current catalog price or availability.
- FR-008: Different contents using a committed scoped key
  produce a conflict. Concurrent same-key requests must never
  commit two purchases.
- FR-009: Distinguish invalid input, missing references,
  insufficient stock, key conflict, retryable contention,
  and unexpected failure without exposing internal details.
  An uncertain commit outcome must not be reported as a
  definite rollback; recovery uses the same key and request.
- FR-010: Persist exactly one pending order-created event with
  its order, following approved decision Q3. Event persistence failure must
  prevent the purchase from committing.
- FR-011: Enforce customer/order/item/event relationships,
  required values, and uniqueness of successful scoped keys
  and order-created events.
- FR-012: Preserve existing catalog behavior and historical
  receipts, including the book-deletion policy in approved decision Q3.
- FR-013: Remain a local classroom backend. Customer identity
  is a reference, not authentication.

### Key Entities

- Customer: identity associated with purchases.
- Book: existing catalog price and available stock.
- Order: committed purchase, customer, timestamp, total.
- Order item: purchased book snapshot, quantity, unit price.
- Idempotency result: scoped key, request identity, receipt.
- Order event: durable pending purchase event serving as outbox.

## Success Criteria

- SC-001: Valid purchase cases produce exact order contents,
  totals, stock reductions, and one event; rejected cases
  produce zero purchase-related changes.
- SC-002: Failure injection at every persistence boundary
  produces zero partial purchases or orphan records.
- SC-003: With stock 5, twenty concurrent distinct-key
  purchases of one copy yield exactly five successes and
  fifteen insufficient-stock outcomes after contention
  retries settle; final stock is zero.
- SC-004: Twenty concurrent equivalent same-key submissions
  plus twenty replays produce one order, one event, and
  only the original stock deduction.
- SC-005: Different-payload key reuse never creates a second
  order or changes stock.
- SC-006: Restart, lost-response recovery, and later catalog
  changes preserve committed receipts and pending events.
- SC-007: Purchase acceptance tests and existing catalog
  regression tests pass with real local test evidence.

## Assumptions and Boundaries

- Q1–Q3 below were approved on 2026-11-29.
- Excluded: queues, semantic search, RAG, payments, shipping,
  UI, authentication, and the textbook extension.
- Customer management, order browsing/editing, cancellation,
  refunds, and event delivery are not included in this slice.
- No implementation or test results are claimed.

### Approved Decision Q1 — Customer and Purchase Contract

Use existing, fixture-provisioned customers only; no customer CRUD.
Reject duplicate book lines and unknown fields. Use positive integer
quantities within the existing stock range (1 through 2,147,483,647),
catalog-price snapshots, and exact safe-integer totals (at most
9,007,199,254,740,991). Return the purchase receipt; defer order browsing.

### Approved Decision Q2 — Idempotency Policy

Use customer-scoped, case-sensitive keys: 1–128 ASCII letters, digits,
hyphens, or underscores. Item ordering does not affect equivalence.
Retain successful keys for the order's lifetime; rejected/rolled-back
attempts do not consume them. Concurrent requests may receive an
explicitly retryable in-progress outcome.

### Approved Decision Q3 — History and Event Contract

Use immutable book snapshots with an optional live book reference,
preserving 001-catalog-search's existing book-deletion behavior.
Persist one pending version-1 order.created event containing
order/customer identities, timestamp, item snapshots, and total.
No dispatch or cleanup is included yet.


## Session 2 Scope Amendment — CHG-COREA-001

The professor's Session 2 requirements extend this feature with the following mandatory Core A outcomes.

- **FR-014 — FTS5:** Provide FTS5-backed search with initial backfill and INSERT/UPDATE/DELETE synchronization while preserving the existing Catalog/Search behavior.
- **FR-015 — React purchase flow:** Provide a minimal React PurchaseForm and OrderReceipt connected to the Worker API. Refresh inventory after successful purchase and expose loading/error states and same-request-key retry.
- **FR-016 — Verification:** Produce automated acceptance evidence, twenty independent concurrency trials, required negative-control stock tests, direct local D1 verification, and traceability/convergence documentation.

### Additional Acceptance Criteria

- **AC-COREA-01:** FTS5 returns expected token-search results after initial backfill.
- **AC-COREA-02:** Book INSERT, UPDATE, and DELETE operations keep the FTS5 index synchronized.
- **AC-COREA-03:** A successful React purchase displays an order receipt and refreshed inventory.
- **AC-COREA-04:** Reusing the same successful request key returns the original order without another stock decrement.
- **AC-COREA-05:** Twenty independent competing-purchase trials never produce negative stock or duplicate committed purchases beyond available inventory.
- **AC-COREA-06:** Negative-control evidence demonstrates the unsafe behavior being guarded against and the protected behavior with the required stock constraint.
- **AC-COREA-07:** Direct D1 queries confirm orders, order_items, stock changes, and exactly one pending order event for a committed purchase.

Durable Objects remain outside scope.


## CHG-COREA-002 — Session 2 Contract Alignment

The newer professor Session 2 requirements supersede the earlier multi-item purchase contract for Core A. The required API is POST /api/orders with customerId, bookId, qty, and requestKey. One logical purchase handles one book and quantity. Durable Objects remain excluded.
