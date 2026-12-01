# Tasks: Read-only Catalog and Search

**Feature:** 001-catalog-search | **Date:** 2026-12-01
**Status:** APPROVED 2026-12-01 — T001–T013 authorized together; implementation and verification complete; student code/evidence review pending.
**Input:** approved [spec.md](spec.md), revised [plan.md](plan.md), constitution v1.0.0.
**Tests:** Executed; final Vitest 23/23, TypeScript, local SQL and HTTP pass. See evidence/read-only-20261201.md.

This list supersedes the previous completed CRUD task list for the revised scope. Previous acceptance and evidence remain historical in Git and evidence/; they do not establish acceptance of read-only behavior. All approved tasks below are completed; execution proof is recorded in evidence/read-only-20261201.md. Task approval does not authorize remote operations, changes to other repositories, docs/llm-wiki/raw/, destructive existing-data operations, commits or pushes.

## Phase 1: Setup

- [X] T001 Align the historical design companions specs/001-catalog-search/research.md, data-model.md, contracts/api.md, quickstart.md and checklists/requirements.md with approved spec.md and plan.md; distinguish retained legacy storage limits from required rules, preserve historical evidence, and run the existing npx vitest run plus npm run typecheck baseline with actual results recorded in specs/001-catalog-search/evidence/read-only-20261201.md.

## Phase 2: Foundations — read-only boundary and data safety

Goal: remove dependency on HTTP writes, prove mutations cannot occur, and retain the schema without a destructive migration.

- [X] T002 Adapt tests/helpers/catalog.ts and fixture setup in tests/catalog.test.ts to direct real-D1 inserts in disposable test state; add POST/PATCH/DELETE/PUT rejection tests across existing book/category collection/item paths, including malformed bodies and a DB spy proving mutation requests never access storage, plus unchanged full snapshots.
- [X] T003 [P] Extend tests/catalog-db.test.ts for the revised storage rules and valid zero/duplicate-title/duplicate-author cases; reuse migrations/0001_catalog.sql unchanged and verify its retained definitions against data-model.md Category.id, Category.name, Book.id, Book.category_id, Book.isbn, Book.title, Book.author, Book.description, Book.price_cents and Book.stock after T001 alignment; flag incompatible limits rather than alter existing data or invent requirements.
- [X] T004 Restrict src/catalog/routes.ts to read-only dispatch by rejecting mutation methods before body parsing or DB access; preserve src/index.ts health/root/fallback and existing read-only GET compatibility, reuse src/catalog/errors.ts, and replace superseded CRUD-success assertions in tests/catalog.test.ts with read-only assertions rather than skipping failing tests.

## Phase 3: User Story 1 — Browse books (P1; MVP)

Independent test: a direct-D1 45-book fixture gives 20/20/5 results in ID order, exactly once, correct joined fields/totals, visible zero stock, empty-catalog success and unchanged snapshots.

- [X] T005 [US1] Add the 45-book fixture and all US1 acceptance 1–5 assertions in tests/catalog.test.ts, including response fields/metadata under FR-008 and full snapshots after each browse request; do not expand sql/seed.sql or overwrite existing catalog state.
- [X] T006 [US1] Reuse and, only where tests show a gap, fix CatalogStore.books in src/catalog/db.ts and GET /api/books composition in src/catalog/routes.ts for omitted-q browsing, joins, ascending IDs, default pages and empty results; run US1 tests and record real outcomes in specs/001-catalog-search/evidence/read-only-20261201.md.

## Phase 4: User Story 2 — Search title or author (P1)

Independent test: exact IDs for title-only/author-only/both matches, ASCII/non-ASCII pairs, excluded-field-only matches, no-match and paginated search fixtures.

- [X] T007 [US2] Extend tests/catalog.test.ts and tests/catalog-validation.test.ts for US2 acceptance 1–7: Book/book equivalence, É/é distinction, title OR author once, description/category-name exclusion, literal quotes/%/_, trimmed q, omitted/blank/NUL/100-versus-101-code-point/repeated q, filtered totals/order/paging and full unchanged snapshots after each search.
- [X] T008 [US2] Reuse and fix only demonstrated gaps in src/catalog/validation.ts searchQuery/textField, src/catalog/db.ts bound literal search predicates and src/catalog/routes.ts query forwarding; prohibit Unicode case folding or added search behavior and record exact-ID verification in specs/001-catalog-search/evidence/read-only-20261201.md.

## Phase 5: User Story 3 — Control result pages (P2)

Independent test: defaults and 1/100 size boundaries, malformed/repeated inputs, large safe pages, and filtering/ordering before pagination against unchanged fixtures.

- [X] T009 [US3] Add all US3 acceptance 1–6 cases in tests/catalog.test.ts and tests/catalog-validation.test.ts: omitted 1/20 defaults, sizes 1/100, size 101, zero/negative/fractional/nonnumeric/unsafe/repeated parameters, beyond-last and huge-safe pages, ascending filtered results and unchanged snapshots.
- [X] T010 [US3] Reuse and fix only demonstrated gaps in src/catalog/validation.ts pagination and src/catalog/db.ts exact offset/count/item logic; retain matching total independently of page length and record US3 results in specs/001-catalog-search/evidence/read-only-20261201.md.

## Phase 6: Cross-cutting verification and review

- [X] T011 Complete read/count/item failure-injection and no-leak/no-empty-success tests in tests/catalog.test.ts, preserve health/root regressions in tests/worker.test.ts and applicable schema/seed/unit regressions, run full npx vitest run and npm run typecheck, fix in-scope src/catalog/ or tests/ failures, and record actual outputs/exit codes in specs/001-catalog-search/evidence/read-only-20261201.md.
- [X] T012 Create a safe read-only verification runner in tests/verify-readonly.mjs using a verified-unused repository-local state and new evidence paths; apply the existing migration only there, run wrangler d1 execute --local for valid fixtures and independent required-field/ISBN/FK/nonnegative-integer rejection probes, confirm ASCII-only search, exact ordered pages and unchanged snapshots, and exercise the local loopback API against the same state; preserve existing data and old evidence, do not reuse historical mutation scripts or delete/reset state.
- [X] T013 Run speckit-converge against specs/001-catalog-search/spec.md, plan.md and tasks.md, then record every acceptance criterion and SC-001–SC-007 as pass/fail/blocked with actual evidence in specs/001-catalog-search/evidence/read-only-20261201.md; report git diff --check, git status --short, changed files, limitations and remaining work for student code/evidence approval without committing or pushing.

## Dependencies and Execution Order

Approval → T001 → T002/T003 → T004 → T005 → T006 → T007 → T008 → T009 → T010 → T011 → T012 → T013.

T002 and T003 can run in parallel after T001 with distinct file ownership. Other source/story tasks share modules and test files, so execute serially. Tests first: observe meaningful red failures before fixing uncovered behavior; reused compliant functionality may already pass and must not be deliberately broken. Tooling failure is not an acceptance-test failure. Task T001 baseline is historical-scope evidence only.

Per-story parallel examples: US1 test work in tests/catalog.test.ts may be independently reviewed against the spec while the assigned writer owns it; US2 query-unit cases in tests/catalog-validation.test.ts can be prepared separately from API cases only after explicit file ownership split; likewise US3 validation versus API cases. No concurrent edits to the same file and no shared-state test execution without proven isolation. Only T003 carries [P] because the default execution assigns each multi-file story task one owner.

## Acceptance and Requirement Coverage

| Acceptance criteria | Tasks | Evidence required |
|---|---|---|
| US1.1–3 / SC-001 | T005–T006, T012 | Exact 45 IDs across default pages 20/20/5, no duplicates/omissions |
| US1.4–5 | T005–T006 | Empty catalog and visible zero-stock fixtures |
| US2.1–3 / SC-002 | T007–T008, T012 | Exact title/author/both result ID sets |
| US2.4 | T007–T008, T012 | Book/book equal; É/é distinct in actual D1 |
| US2.5–6 | T007–T008 | Description/category-only exclusions and empty no-match |
| US2.7 / US3.6 | T007–T010 | Matching total and sorted filtering before paging |
| US3.1–5 / SC-003–004 | T009–T010 | Defaults, sizes 1/100, invalid 400s, empty beyond-last |
| SC-005–006 | T003, T011–T012 | Real invalid-data rejection and valid zero/nonunique-title/author inserts |
| SC-007 | T002, T005, T007, T009, T012 | Full row/sequence snapshots after each browse/search check |

| Functional requirements | Tasks |
|---|---|
| FR-001 | T002, T004–T010, T012 |
| FR-002, FR-008 | T005–T006 |
| FR-003, FR-004 | T007–T008, T012 |
| FR-005 | T007–T008, T009 |
| FR-006, FR-007 | T005–T010, T012 |
| FR-009, FR-010, FR-011, FR-012, FR-013 | T003, T011–T012 |
| FR-014 | T011 |

## Implementation Strategy and Gates

13 tasks: setup 1; foundations 3; US1 2; US2 2; US3 2; final verification/review 3. One explicit approval covers this full task set, not an automatic acceptance of code/evidence. MVP is the read-only boundary plus US1; then search and pagination verification, full tests, local SQL/HTTP and convergence. No deployments.

All existing-data deletion, destructive migrations, major specification conflicts, dependency/configuration changes outside authorized paths, or missing safety decisions remain stop conditions. Direct inserts and cleanup may concern only newly created owned disposable test fixtures; never existing seed/user data or old persisted states. Keep FR-004 unchanged. Do not promote undocumented legacy schema limits into new requirements; report a substantive conflict before changing them.

Planning commands: setup-plan.sh and setup-tasks.sh with SPECIFY_FEATURE_NO_PERSIST=1 resolved this feature; extensions.yml is absent, so no before/after hooks. No application tests or local SQL were executed during planning. No completed checkbox or historical evidence is reused as proof of this revision. Final task format validation requires sequential T001–T013, explicit paths, and US labels on all story tasks.
