# Quickstart: Purchase Validation

This is a **future validation guide**, not evidence of execution. Purchase implementation, migration, fixtures, and tests do not exist yet. Run only after separately approved implementation tasks are completed. Scope is the approved [SC-001–007](spec.md); see the [contract](contracts/purchase-api.md) and [data model](data-model.md).

## Prerequisites

- Run commands from the repository root with existing project dependencies available.
- Use only a disposable local D1 environment; no remote commands or deployment.
- The future purchase migration and customer fixtures must be present first.
- Use a fresh local database for seed execution: the current seed is not an upsert. Do not rerun it on existing data or delete existing state to make it pass.

## Local setup after implementation

Use a dedicated local persistence path inside the repository that is unused before setup:

~~~sh
npx wrangler d1 migrations apply bookstore-db --local --persist-to .wrangler/purchase-validation
npx wrangler d1 execute bookstore-db --local --persist-to .wrangler/purchase-validation --file sql/seed.sql
npm run dev -- --local --persist-to .wrangler/purchase-validation
~~~

These commands use the actual database name in wrangler.jsonc. The planned customer seed addition must be present; do not infer a customer identity before inspecting fixtures. Use the loopback URL printed by Wrangler.

## Required automated checks

~~~sh
npx vitest run
npm run typecheck
~~~

The purchase test implementation must cover only the approved acceptance scenarios, alongside unchanged catalog tests. Test fixtures own their state; failure injection remains test-only and exercises actual D1 rollback.

## Bounded acceptance evidence

| Criterion | Procedure and required outcome |
| --- | --- |
| SC-001 | Submit a valid basket through POST /api/purchases and inspect its receipt, order/items, stock, key, event. Verify exact snapshots/totals/deductions and one pending event. Approved invalid/missing/insufficient-stock cases leave zero effects. |
| SC-002 | In the local test harness inject failures at order, item, stock guard, total/receipt, and event persistence. Compare affected tables and stock against before-state: no partial purchase, orphan record, or consumed key. |
| SC-003 | From controlled stock 5, issue twenty concurrent distinct-key one-copy requests. Settle retryable contention using bounded test retries: five successes, fifteen insufficient-stock results, final stock zero. |
| SC-004 | Issue twenty equivalent simultaneous same-key requests, then twenty replays, including reordered lines. Exactly one order/event and original deductions; settled successes identify the original receipt. |
| SC-005 | Reuse a key with different contents sequentially and concurrently. No second committed purchase or stock change; committed-key mismatch is conflict. |
| SC-006 | Retry after discarding a successful response; change/delete catalog books; stop and restart the local Worker using the same persistence path. Original receipts and pending events remain intact and unduplicated. |
| SC-007 | Record actual Vitest/typecheck results and relevant local SQL output; catalog regression tests remain passing. |

Use only the fixture changes necessary for these cases. A retry limit reached is an unmet criterion, not a passing settled result. No larger load campaign or unrelated checks are required.

## Local SQL inspection after implementation

~~~sh
npx wrangler d1 execute bookstore-db --local --persist-to .wrangler/purchase-validation --command "SELECT id, customer_id, total_cents FROM orders; SELECT order_id, purchased_book_id, quantity, unit_price_cents FROM order_items; SELECT id, stock FROM books; SELECT order_id, type, version, status FROM order_events; PRAGMA foreign_key_check;"
~~~

Inspect the exact fixture order/key/receipt as needed for SC-001–006, using the model's column names. Compare before/after state; counts alone do not prove stock or receipt integrity. Expected: complete matching orders/items, exact stock, one pending event per committed order, and no foreign-key violations. This command is not runnable against the current catalog-only schema.

## Evidence and stop condition

Record commands, actual outputs, and passing/failing/blocked results against SC-001–007. All purchase runtime checks are currently **Not verified**. If D1 behavior contradicts the approved design or a missing requirement is discovered, report it rather than adding features, widening tests, or claiming success. No remote validation, queue delivery, or excluded feature belongs in this guide.
