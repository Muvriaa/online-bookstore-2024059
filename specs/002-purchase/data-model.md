# Data Model: Purchase

Approved design, 2026-11-29. Requirements: [spec.md](spec.md); transaction design: [plan.md](plan.md). No schema has been implemented.

## Entities

| Entity | Fields and constraints |
| --- | --- |
| customers | id: positive safe-integer primary key, fixture-provisioned. No profile/contact fields or CRUD. |
| orders | id: generated stable identity; customer_id: required FK to customers; created_at: stable timestamp; total_cents: integer 0..9,007,199,254,740,991; idempotency_key: required case-sensitive text; canonical_request: required normalized request; receipt: stored immutable completed receipt. |
| order_items | order_id: required FK; purchased_book_id: immutable positive safe-integer identity; live_book_id: nullable FK to books with ON DELETE SET NULL; isbn/title/author: purchase-time snapshots; unit_price_cents: integer 0..2,147,483,647; quantity: integer 1..2,147,483,647. Composite identity/uniqueness on (order_id, purchased_book_id). |
| order_events | id: stable generated event identity; order_id: required FK and unique order-created event; type: order.created; version: 1; status: pending; occurred_at: purchase timestamp; payload: immutable receipt facts. |

Order and event identities are generated before preparing their batch so all statements can reference the same identities without an application-side read between writes. Their concrete encoding is internal; the API exposes opaque strings. Customer and book identities retain existing positive safe-integer conventions.

## Relationships and lifetime

One customer has many orders; an order contains one or more distinct purchased-book items and exactly one order-created event. Orders hold successful idempotency results: no separate reservation table. Required FKs prevent orphan children and missing customers. Do not cascade-delete purchase history through catalog changes.

Each item's immutable purchased_book_id is separate from its optional live_book_id. Catalog deletion sets only live_book_id to null. Snapshots, stored receipt, and event payload remain unchanged. Book updates likewise do not rewrite history.

## Idempotency identity

- Unique (customer_id, idempotency_key), using binary/case-sensitive text comparison.
- Keys contain 1–128 ASCII letters, digits, hyphens, or underscores.
- Canonical contents are customer identity and distinct book/quantity pairs sorted numerically by book identity; input order is irrelevant.
- Store complete canonical contents and compare them directly; prices and timestamps are server facts, not request equivalence inputs.
- Successful keys remain for the order lifetime. Rejected/rolled-back attempts leave no stored key. No expiry or cleanup exists here.

## Validation and atomic invariants

- Reject empty baskets, duplicate book lines, unknown input fields, invalid identities/quantities, missing or invalid keys, and unsafe totals, as specified.
- Snapshot values come from catalog reads inside the transaction, never caller prices.
- Each item uses a guarded arithmetic stock decrement and explicit SQL failure when exactly one book was not updated. Missing-book inserts must fail rather than produce zero rows.
- Item subtotal is calculated in database integer arithmetic; compare it with remaining safe total allowance before addition.
- Order header/key, complete items, stock, final receipt, and event form one indivisible batch. Required final writes must fail on absent output.
- No empty or incomplete order may escape a successful purchase batch. Its temporary internal header is not a persisted business state or durable in-progress lifecycle.
- Final receipt and event payload are derived from stored snapshots and total. They must not be reconstructed from the current catalog on replay.
- Required-value, numeric, relationship, and uniqueness constraints enforce applicable rules in storage as well as request validation. Narrow triggers supply atomic stock/total failure guards.

## State transitions

A purchase either commits completely or leaves no effects. There is no cancellation, order-editing, or fulfillment transition. The event is created pending and stays pending; no dispatch, delivery state, or cleanup is included.
