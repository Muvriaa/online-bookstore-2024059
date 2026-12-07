# Change Log

## CHG-COREA-001 — Session 2 required scope alignment

**Date:** 2026-12-07

**Reason:** The newer professor Session 2 requirements add mandatory Core A work not covered by the original 002-purchase scope.

**Added requirements:**
- FTS5 search with initial backfill
- FTS5 INSERT/UPDATE/DELETE synchronization
- React PurchaseForm and OrderReceipt
- inventory refresh after purchase
- loading and error states
- same-request-key retry
- twenty independent concurrency trials
- required negative-control tests
- direct local D1 verification evidence
- traceability and convergence documentation

**Preserved:**
- Existing Catalog/Search behavior
- Existing approved atomic purchase, stock integrity, idempotency, and outbox requirements

**Explicitly skipped:**
- Durable Objects, because they are optional
- remote migrations and deployment during Core A implementation


## CHG-COREA-002 — Session 2 Contract Alignment

The professor Session 2 instructions require the simpler single-book POST /api/orders contract. This supersedes the earlier multi-item Core A design. Durable Objects remain skipped because they are optional.
