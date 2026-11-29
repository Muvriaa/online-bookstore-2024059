# Research: Core A Purchase

Date: 2026-11-29. Based on the approved [specification](spec.md) and [plan](plan.md). Decisions are documentary design; runtime behavior is **Not verified**.

## 1. Atomic D1 transaction

**Decision:** Use one D1 batch for header/key, items, stock changes, receipt, and event. Missing-row cases must raise explicit SQL errors; stock and total guards use narrow triggers with RAISE(ABORT).

**Rationale:** D1 documents sequential transactional batch execution and rollback on statement failure. A zero-row update is successful SQL, so it cannot serve as the failure signal. Within the item trigger, check changes() immediately after the guarded book update. Guard missing books and required receipt/event writes as well. Existing catalog migration already uses aborting triggers.

**Alternatives considered:** Independent writes can leave partial purchases. Interactive BEGIN/COMMIT is not the chosen D1 Worker API transaction mechanism. Application mutexes do not protect all request instances. Separate infrastructure is unnecessary.

**Sources:** [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch), [SQLite trigger RAISE](https://www.sqlite.org/lang_createtrigger.html), [SQLite changes()](https://www.sqlite.org/lang_corefunc.html).

## 2. Snapshot and exact arithmetic

**Decision:** Read catalog snapshots inside the batch. Use database integer arithmetic and compare each item subtotal against MAX_SAFE_INTEGER minus the running total before addition. Serialize only validated safe integer totals to JSON.

**Rationale:** The maximum unit price and quantity are each 2,147,483,647; their product fits SQLite signed 64-bit integer arithmetic, but may exceed JavaScript's exact integer range. Checking before addition avoids an overflowing aggregate and rounded application calculations. Guarded stock subtraction avoids stale absolute writes.

**Alternatives considered:** Pre-reading catalog prices or calculating unchecked JavaScript totals risks stale snapshots or rounding. Summing unchecked large subtotals before validation risks overflow.

**Sources:** Existing catalog migration and approved Q1; [SQLite expressions and integer arithmetic](https://www.sqlite.org/lang_expr.html), [D1 JSON functions](https://developers.cloudflare.com/d1/sql-api/query-json/).

## 3. Successful idempotency on orders

**Decision:** Store a unique binary/case-sensitive customer/key pair, complete canonical request, and final receipt on the order. Insert the unique key first in the batch. Sort book/quantity pairs by numeric book identity for equivalence. Successful keys last for the order lifetime.

**Rationale:** The successful order itself is the durable idempotency result. Rollback removes its key automatically. The first unique insert prevents a same-key competitor from reducing stock before discovering a conflict. Compare complete canonical contents, not only a hash. A loser reads the winner; unresolved contention is retryable. Uncertain commit is recovered by same-key lookup and never asserted to be rollback without evidence.

**Alternatives considered:** A durable in-progress/reservation table introduces expiry and cleanup outside this scope. Hash-only equality adds unnecessary collision handling. Generating a new key after an uncertain commit risks duplicates.

**Sources:** Approved Q2 and FR-007–009; [D1 execution/concurrency limits](https://developers.cloudflare.com/d1/platform/limits/).

## 4. Durable history and pending event

**Decision:** Keep immutable purchased-book snapshots plus an optional live book FK cleared on deletion. Store one immutable version-1 order.created event with stable identity and receipt facts, status pending, atomically with its order.

**Rationale:** Preserves 001's book deletion while maintaining historical receipts and replay. A uniqueness constraint prevents duplicate order-created events. Event persistence failure aborts the purchase. Pending is the only lifecycle state in this feature.

**Alternatives considered:** Restricting purchased-book deletion would change approved catalog behavior. Queues, consumers, dispatch, and cleanup exceed scope. No separate outbox service or table beyond order_events is needed.

**Sources:** Approved Q3, FR-010–012; [D1 foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/).

## Validation boundary

No prototype, migration, runtime test, or new benchmark was executed for this plan. Exact trigger/batch error mapping and rollback must be demonstrated by the approved SC-001–007 evidence during implementation. No requirements ambiguity remains; unsupported behavior discovered then must be raised rather than silently changing the specification.
