# Implementation Plan: Read-only Catalog and Search

**Date:** 2026-12-01 | **Actual Git branch:** main | **Feature:** 001-catalog-search
**Authority:** [spec.md](spec.md), approved 2026-12-01. **Gate:** T001–T013 approved together on 2026-12-01; execution evidence is recorded separately.

## Summary

Adapt the existing working CRUD implementation rather than rebuild it. Keep read-only catalog browsing, literal ASCII-case-insensitive title/author search, pagination and relational integrity. Disable every public book/category mutation path before considering the feature read-only. Preserve existing data and historical migrations. No purchases, UI, semantic search, RAG, remote operations or dependency upgrades.

## Technical Context

- TypeScript strict ES2022 Worker, existing Cloudflare D1 DB binding in wrangler.jsonc.
- Existing Vitest/Cloudflare plugin, Wrangler and TypeScript toolchain; package.json ranges are not installed-version evidence.
- No additional runtime packages, configuration edits or new service proposed.
- Verification: npx vitest run, npm run typecheck, actual Wrangler d1 execute --local on new repository-local disposable state.
- Dataset: required 45-book browse fixture plus focused search/integrity fixtures. No invented performance targets.

## Constitution Check

Spec approval is recorded; implementation approval is deliberately separate. Only spec metadata, plan.md and tasks.md are written in this planning pass. No code/data mutation, remote action, commit or push. Existing untracked docs/llm-wiki/raw/migrations/ is untouched. A single writer owns the three planning files. Actual tests are not claimed from source review or old evidence. Any required data-destructive schema change or substantive requirement conflict stops affected work.

Pre-design and post-design checks pass for planning; implementation remains gated. Existing design companions contain superseded CRUD requirements and MUST NOT override spec.md. Do not use their old FR/SC numbers as current traceability.

## Project Structure and Reuse Findings

| Existing asset | Reuse / required adaptation |
|---|---|
| src/catalog/db.ts CatalogStore.books | Reuse prepared count/items queries, category join, identical search predicate, ID order and bounded BigInt offset; do not rewrite without failing evidence |
| src/catalog/validation.ts pagination/searchQuery/textField | Reuse default 1/20, max 100, positive safe integer checks, duplicate-parameter checks, trim/code-point/NUL validation |
| src/catalog/routes.ts | Currently exposes POST/PATCH/DELETE on books/categories; add early method rejection and eliminate their reachable mutation dispatch |
| src/catalog/errors.ts, types.ts | Reuse existing sanitized error envelope and DB types |
| src/index.ts | Preserve existing root/health/fallback; no unrelated router rewrite |
| migrations/0001_catalog.sql | Reuse categories/books, FK, unique 13-digit ISBN, required text, integer/nonnegative checks; do not rewrite applied migration |
| tests/helpers/catalog.ts | Reuse real D1 migration and snapshot helpers; setup must use direct fixture inserts, not HTTP writes |
| tests/catalog.test.ts | Replace obsolete CRUD success scenarios with mutation rejection and read-only acceptance scenarios; preserve useful search/browse/error assertions |
| tests/catalog-db.test.ts, catalog-validation.test.ts, catalog-extreme.test.ts, catalog-seed.test.ts | Reuse applicable integrity/query/seed regressions; old write-validator tests are legacy implementation checks, not new scope |
| sql/seed.sql, data/books.sample.json | Preserve existing six-book sample, use separate 45-book test fixture rather than alter existing data |
| tests/verify-local.mjs, verify-http.mjs, sql-cases.mjs | Inspect only before reuse: historical scripts contain hard-coded old state/evidence and CRUD lifecycle checks; do not execute unchanged |

## Phase 0: Decisions and Risks

1. Reuse SQL instr(lower(...),lower(?)) for literal substring matching, bound q twice. Verify ASCII-only behavior with Book/book and É/é in real D1; no Unicode folding or wildcard semantics.
2. Reuse exact pagination calculation and same filters for count/items. Confirm 45 rows produce 20/20/5, and filtered pagination is applied after ordering.
3. Reject mutation methods before body parsing or DB access. Existing 405 envelope is a conservative implementation choice, not a new business requirement. Retain existing read-only item/category GET compatibility without extending it; only GET /api/books is a required new-spec acceptance surface.
4. Do not remove tables, rebuild data, reset sequences, rewrite historical migrations, or prune unrelated code merely to shrink scope. Unreachable legacy store helpers can remain; public mutation dispatch cannot.
5. Existing schema has legacy upper limits (200-character title/author, 2,147,483,647 numeric maximum), normalization, description/category constraints and identity triggers absent from the new minimum rules. Preserve them without claiming them as newly approved requirements. If a required valid case needs those limits relaxed, stop for a specification/schema decision rather than destructive migration. The revised specification does not explicitly promise unbounded storage values.
6. Old evidence proves only its historical scope. Do not overwrite it or rerun scripts into old persisted state. New proof gets a new evidence namespace.

## Phase 1: Current Design and Contract

This plan embeds the current design because this pass is limited to three files. research.md, data-model.md, contracts/api.md, quickstart.md and checklists/requirements.md remain historical and need a targeted alignment task before implementation tooling relies on them.

### Data model

Category has ID/name; Book has ID, category reference, ISBN, title, author, description, price_cents and stock. category_name is joined output, not stored duplication. A category may have many books; every book has one valid category. ISBN is unique, required and exactly 13 ASCII digits without checksum validation. Price/stock are required nonnegative integers. Title/author are required and nonblank, not unique. Enforce current constraints in real storage and test with direct D1 fixtures, never an added write API.

### Read contract

GET /api/books returns HTTP 200 with items, page, page_size and total. Each item exposes all fields in FR-008. Omitted q browses; q is one trimmed, NUL-free, 1–100-code-point literal title OR author substring. ASCII letters fold; all non-ASCII characters match exactly. Quotes, percent and underscore are literal. Description/category-name matches do not qualify. page/page_size default 1/20, positive safe integers, size at most 100. Invalid/repeated supported parameters return 400. Order IDs ascending before paging; out-of-range pages return empty items with actual total. Unexpected count/item DB failures use sanitized errors, not empty success.

### Safe verification guide

After task approval, first run existing tests/typecheck as baseline with repository-local caches/logs where supported. Update tests first; observe meaningful failures for exposed mutation routes and newly required coverage, not tooling failure. Apply existing migration only to a verified-unused repository-local persisted path. Use Wrangler --local explicitly for fixture inserts and integrity probes; never point at default/preserved state. Compare snapshots after every read and rejected invalid-data probe. Do not invoke old lifecycle/delete/reset scripts. Any cleanup must be confined to newly created, explicitly owned disposable fixtures; retained data stays untouched. Capture actual commands, exit codes and outputs; report failures honestly. Then run speckit-converge and obtain code/evidence review approval.

## Traceability

| Requirement / criterion | Planned implementation or retained component | Tasks |
|---|---|---|
| FR-001 read-only; SC-007 | method guard, direct fixture setup, snapshots | T002–T004, T005, T007, T009 |
| FR-002 browse; FR-008 representation | routes/books query and join | T005–T006 |
| FR-003 OR/literal; FR-004 ASCII | bound instr/lower predicates | T007–T008 |
| FR-005 query validation; SC-004 | existing searchQuery/textField | T007–T008, T009–T010 |
| FR-006 pagination; FR-007 ordering; SC-001/003 | existing pagination/count/offset/items | T005–T006, T009–T010 |
| FR-009 categories; FR-010 ISBN; FR-011 numeric; FR-012 text; FR-013 storage; SC-005/006 | existing schema plus real D1 tests | T003, T011–T012 |
| FR-014 failures | existing error handler and failure injection | T011 |
| SC-002 exact search IDs | focused search fixture | T007–T008, T012 |
| US1 acceptance 1–5 | 45-book/default pages/empty/zero-stock | T005–T006 |
| US2 acceptance 1–7 | title/author/both/case/exclusions/empty/paging | T007–T008 |
| US3 acceptance 1–6 | default/bounds/invalid/beyond-last/filter-before-page | T009–T010 |

## Workflow and Completion

Setup scripts resolved this feature with SPECIFY_FEATURE_NO_PERSIST=1; no metadata rewrites. No extensions.yml exists; no before/after plan/tasks hooks registered. Current branch is main (script output feature label 001-catalog-search is not a created branch). Tasks supersede old checked CRUD tasks; prior accepted evidence remains historical, not discarded or relabeled. No baseline tests or local SQL executed during this planning pass: reviewed source shows cleanup/mutation behavior and the mandatory task approval gate is the efficient next step.

Next: present all tasks together for one approval; then implement only those tasks. No implementation completion claim. No complexity exception or new infrastructure needed.
