# Purchase API Contract

Approved technical design, 2026-11-29. Requirements: [specification](../spec.md); [data model](../data-model.md). Endpoint is planned, not implemented. Local classroom use only; customer identity is not authentication.

## POST /api/purchases

Require JSON media type using the existing catalog parsing convention and an Idempotency-Key header. Header value: 1–128 ASCII letters, digits, hyphens, or underscores, compared case-sensitively within the customer scope.

Body fields:
- customer_id: positive safe integer identifying an existing fixture customer.
- items: nonempty array; each object contains only book_id (positive safe integer) and quantity (integer 1..2,147,483,647).

Reject unknown fields and duplicate book identities. Caller supplies no prices, totals, order identities, or states. Item order does not change request equivalence. The server captures catalog prices and snapshots in the transaction; total_cents must be exact and at most 9,007,199,254,740,991.

## Success receipt

201 for a newly committed purchase; 200 for equivalent replay. Both return the same stable receipt shape:
- order_id: opaque generated string.
- customer_id: numeric customer identity.
- created_at: stable purchase timestamp string.
- items: sorted by numeric purchased book identity, each containing book_id, isbn, title, author, quantity, and unit_price_cents from the purchase snapshot.
- total_cents: exact numeric total.

A replay returns the original receipt body, not current book data. The nullable live book reference is internal and is not used to change the receipt after deletion.

## Idempotency and concurrency

1. Structurally validate the request and canonicalize its items.
2. If a committed scoped key exists, return its receipt for equivalent contents, otherwise return key conflict. Do not require current catalog availability for replay.
3. A fresh attempt uses the unique customer/key insert first in one transaction. Competing equivalent attempts may return the winner's receipt or an explicitly retryable result; differing contents cannot both commit.
4. Rejected or rolled-back attempts do not consume keys. Corrected attempts may reuse a key that has no committed result.
5. An uncertain commit outcome is not a confirmed failure. Recover by repeating the same key and contents, never by automatically generating a new key.

## Errors

Use the existing catalog-compatible envelope: an error object with code, readable message, and optional field. Never expose SQL, stack traces, or storage internals.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | Invalid request, key, or quantity |
| 400 | TOTAL_OVERFLOW | Exact total exceeds the approved safe range |
| 404 | CUSTOMER_NOT_FOUND | Customer does not exist for a fresh purchase |
| 404 | BOOK_NOT_FOUND | Requested book does not exist for a fresh purchase |
| 409 | INSUFFICIENT_STOCK | At least one line cannot be fulfilled; no partial purchase |
| 409 | IDEMPOTENCY_CONFLICT | Committed scoped key has different contents |
| 503 | PURCHASE_RETRYABLE | Contention/in-progress result is unresolved; retry same key/request |
| 503 | COMMIT_OUTCOME_UNKNOWN | Commit cannot yet be confirmed; retry same key/request to recover |
| 500 | INTERNAL_ERROR | Unexpected failure with a sanitized message |

Retain existing unsupported-method and JSON parsing conventions; no additional endpoint is introduced. Retry messages must explicitly say to retain the same key and request. Do not label an unknown commit outcome as rollback.

## Event boundary

The transaction also persists exactly one event with stable id, order_id, type order.created, version 1, status pending, occurrence timestamp, and receipt-shaped immutable payload. It is inspected in local storage for acceptance evidence, not exposed through a new endpoint. No queue, publisher, consumer, dispatch, or cleanup contract exists in this feature.


## Superseding Session 2 Contract

For Core A implementation, use POST /api/orders with JSON fields customerId, bookId, qty, and requestKey. New purchase returns 201. Same key and same payload returns 200 with the same receipt and no second stock decrement. Same key with different payload returns 409.
