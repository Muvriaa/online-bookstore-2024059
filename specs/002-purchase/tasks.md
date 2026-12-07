# Tasks: Core A — FTS5 and Atomic Purchase

## Phase 1 — Foundation

- [ ] T001 Review current catalog routes, migration, seed, and tests before making Core A changes
- [ ] T002 Update `package.json` and TypeScript configuration only with the minimum React/Vite dependencies and scripts required for the professor UI
- [ ] T003 Create `migrations/0002_purchase.sql` with customers, orders, order_items, order_events, required PK/FK/UNIQUE/CHECK constraints, FTS5 table, initial backfill, and FTS5 synchronization triggers
- [ ] T004 Update `sql/seed.sql` with synthetic customer fixture data while preserving existing books/categories

## Phase 2 — Purchase Core

- [ ] T005 [US1] Implement purchase request/receipt types in `src/purchase/types.ts`
- [ ] T006 [US1] Implement strict request validation in `src/purchase/validation.ts`
- [ ] T007 [US1] Implement guarded stock decrement, order creation, order_items, idempotency result, and pending order event atomically in `src/purchase/db.ts`
- [ ] T008 [US1] Implement `POST /api/orders` and structured errors in `src/purchase/routes.ts`
- [ ] T009 [US1] Integrate purchase routing in `src/index.ts`

## Phase 3 — FTS5 Search

- [ ] T010 [US1] Add FTS5 search implementation without breaking existing Catalog/Search behavior in `src/catalog/routes.ts`
- [ ] T011 [US1] Add FTS5 backfill and INSERT/UPDATE/DELETE synchronization verification in `tests/fts5.test.ts`

## Phase 4 — React Full-Stack UI

- [ ] T012 [US1] Create minimal React application shell in `frontend/src/App.tsx`
- [ ] T013 [US1] Create catalog/search UI in `frontend/src/components/BookCatalog.tsx`
- [ ] T014 [US1] Create purchase form with request-key reuse support in `frontend/src/components/PurchaseForm.tsx`
- [ ] T015 [US1] Create receipt display in `frontend/src/components/OrderReceipt.tsx`
- [ ] T016 [US1] Add inventory refresh plus loading/error handling in the React application
- [ ] T017 [US1] Configure the minimum local/full-stack build path in `frontend/` and `wrangler.jsonc`

## Phase 5 — Automated Verification

- [ ] T018 [US1] Add normal purchase, insufficient-stock, rollback, and receipt tests in `tests/purchase.test.ts`
- [ ] T019 [US2] Add idempotent replay, changed-request-key conflict, and same-key retry tests in `tests/idempotency.test.ts`
- [ ] T020 [US2] Add twenty independent concurrency trials in `tests/concurrency-core-a.mjs`
- [ ] T021 [US2] Add required unsafe/safe stock negative-control verification in `tests/negative-control-core-a.mjs`
- [ ] T022 [US3] Verify exactly one pending outbox event per committed order in `tests/outbox.test.ts`
- [ ] T023 Run existing Catalog/Search regression tests and Core A tests; fix only actual failures
- [ ] T024 Run local D1 assertions for stock, orders, order_items, events, FTS5 synchronization, and idempotency

## Phase 6 — Evidence and Convergence

- [ ] T025 Save actual Core A verification output under `specs/002-purchase/evidence/`
- [ ] T026 Create/update `docs/traceability.md` mapping Core A acceptance criteria to code and real verification
- [ ] T027 Record only required Core A findings in the project wiki without modifying raw evidence
- [ ] T028 Run final typecheck, build, tests, git diff checks, and verify no secrets or generated local state are staged
- [ ] T029 Commit the verified Core A implementation and create the required `core-a` tag only after all mandatory checks pass

## Explicitly Skipped

- Durable Objects
- extra UI styling
- payments
- shipping
- authentication
- remote deployment during this phase
- unrelated refactors
