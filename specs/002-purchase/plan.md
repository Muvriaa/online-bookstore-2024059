# Implementation Plan: Purchase

**Branch**: `main` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Approved `specs/002-purchase/spec.md`.
**Status**: Plan approved 2026-11-29; documentation only. Implementation and runtime acceptance are **Not verified**.

## Summary

Implement one local purchase endpoint using a single D1 transactional batch for order, items, stock, successful idempotency result, and one pending order event. Preserve catalog behavior and book deletion. No new dependencies or infrastructure.

Scope is fixture customers, orders, order_items, atomic purchase, stock integrity, concurrency, idempotency, and pending outbox. Exclude queues, payments, shipping, UI, authentication, RAG, semantic search, textbook extensions, customer management, order browsing/editing, cancellations, refunds, and event delivery.

## Technical Context

**Language/Version**: TypeScript ^5.7, ES2022.
**Primary Dependencies**: Existing Cloudflare Worker, Wrangler ^4; no additions.
**Storage**: D1 binding `DB`, database `bookstore-db`, SQLite constraints/triggers and transactional `DB.batch()`.
**Testing**: Vitest ^4.1 with existing @cloudflare/vitest-plugin; local Wrangler SQL evidence.
**Target Platform**: Local classroom Worker/D1 environment only.
**Project Type**: Backend web service.
**Performance Goals**: No new latency or throughput requirement.
**Constraints**: Stock/price 0..2,147,483,647; quantities 1..2,147,483,647; exact totals at most 9,007,199,254,740,991. No partial purchase or overselling.
**Scale/Scope**: One endpoint; concurrency evidence limited to the approved twenty-request cases.

## Constitution Check

Pre-research and post-design gates pass at documentation level:
- Requirements trace to the approved spec only; no added features or acceptance criteria.
- Student approved this plan; implementation still requires a separately approved task list.
- Real runtime evidence remains unexecuted, never inferred from documentation.
- PK/FK, uniqueness, required values, integer constraints, and atomicity enforce approved integrity rules.
- One writer owns these five documents; existing work is preserved.
- No wiki, protected paths, secrets, deployment, remote migration, or deletion changes.

## Project Structure

### Documentation (this feature)

- [spec.md](spec.md): unchanged approved requirements.
- [plan.md](plan.md): this approved plan.
- [research.md](research.md): decisions, rationale, alternatives, sources.
- [data-model.md](data-model.md): entities and integrity rules.
- [contracts/purchase-api.md](contracts/purchase-api.md): request/receipt/errors.
- [quickstart.md](quickstart.md): future bounded local validation.

No tasks document is created in this phase. Feature selection is explicitly `specs/002-purchase`; existing feature metadata is not changed by this five-file approval.

### Source Code (repository root)

Later implementation, not created here:
- `migrations/0002_purchase.sql`: purchase tables and narrow integrity triggers.
- `src/purchase/{routes,validation,db,types,errors}.ts`: follow existing catalog module layout.
- `src/index.ts`: route integration.
- `src/catalog/types.ts`: minimal shared D1 batch type support only.
- `sql/seed.sql`: fixture customer identities.
- `tests/purchase*.test.ts` and purchase helpers: approved acceptance evidence using existing harness conventions.

**Structure Decision**: Extend the existing single Worker project; no ORM, service split, or catalog redesign.

## Phase 0 — Research Decisions

See [research.md](research.md). Use D1 batch rollback, explicit SQL failure guards, unique-key ownership before stock mutation, exact database-side arithmetic, and immutable history. No requirement clarification remains open. Documentary feasibility does not establish runtime acceptance.

## Phase 1 — Design

### Transaction boundary

1. Validate request shape and canonicalize items by numeric book identity. Look up a committed scoped key before current availability checks.
2. For a fresh purchase, begin one D1 batch by inserting its order header with unique customer/key and canonical request. This is the key-ownership fence.
3. Read catalog snapshots inside that batch and insert every item. Missing references must explicitly fail, not silently insert zero rows.
4. Narrow item triggers apply guarded arithmetic stock decrements, immediately verify exactly one affected book with SQL `changes()`, and `RAISE(ABORT)` otherwise. Accumulate the exact subtotal only after checking remaining safe-integer allowance.
5. Finalize the stored receipt and exactly one pending event from stored items and total. Required writes must explicitly fail if no expected row is produced.
6. Return success only after the complete batch commits. Any failure rolls back all components, including the key.

Do not use independent writes, interactive BEGIN/COMMIT, application locks, or authoritative pre-read prices/stock. An empty update/insert/select is not itself an error. The header is incomplete only within the transaction and must never be committed without its receipt and event.

### Concurrency and idempotency

Unique customer/key ownership precedes stock checks. On a competing key failure, read the winning committed order and compare complete canonical contents: equivalent returns its receipt, different returns conflict. If unresolved contention remains, return a retryable outcome. No durable in-progress record is introduced.

A lost or uncertain commit response is recovered through the same key/request. Attempt a committed-result lookup; if still uncertain, return a distinct outcome-unknown response, not a rollback claim. Replays do not depend on current catalog availability or prices.

### History and outbox

Immutable snapshots and stored receipts survive catalog changes. A separate nullable live book FK uses ON DELETE SET NULL. One version-1 order.created event contains receipt facts and remains pending; no publication, processing, cleanup, or delivery state is added.

### Acceptance traceability

| Criterion | Bounded planned evidence | Requirements |
| --- | --- | --- |
| SC-001 | Exact valid purchase and zero effects on approved rejection cases | FR-001–006, FR-009–011 |
| SC-002 | Real D1 failure injection at order, item, stock, total/receipt, event boundaries; compare before/after state | FR-003–005, FR-010–011 |
| SC-003 | Twenty distinct keys, stock five: five successes, fifteen insufficient stock after contention settles, stock zero | FR-004–005, FR-009 |
| SC-004 | Twenty simultaneous equivalent keys plus twenty replays: one order/event/deduction, including item-order equivalence | FR-007–008, FR-010 |
| SC-005 | Sequential/concurrent unequal contents cannot duplicate effects | FR-007–009 |
| SC-006 | Restart, lost response, catalog edits/deletion preserve receipts/events | FR-006–008, FR-010–012 |
| SC-007 | Real Vitest, typecheck, necessary local D1 evidence, unchanged catalog regressions | FR-012–013 and acceptance criteria |

No extra stress campaign or unrelated verification. Test-only fault injection must exercise actual D1 rollback rather than mocked transaction success.

## Complexity Tracking

No constitutional exception. Narrow triggers provide the explicit failure semantics needed by the approved atomic batch; no additional infrastructure or lifecycle is justified.


## Session 2 Required Scope Amendment

CHG-COREA-001 supersedes the earlier exclusion of FTS5 and UI for this feature.

The minimum Core A implementation now includes:

- `migrations/0002_purchase.sql` for customers, orders, order_items, order_events, purchase integrity, FTS5, backfill, and synchronization triggers.
- `src/purchase/` for validation, atomic purchase, idempotency, receipt generation, and outbox persistence.
- existing catalog routing extended only as needed to expose FTS5 without breaking existing Catalog/Search behavior.
- a minimal React + TypeScript interface for catalog/search, purchase submission, receipt display, inventory refresh, loading, and error states.
- automated Core A tests, twenty concurrency trials, negative-control evidence, direct D1 verification, and traceability.

Durable Objects are explicitly skipped.
Remote migration and deployment remain outside this implementation phase.
