# Catalog execution coverage — 2026-11-25

This is execution evidence, not student approval. The approved spec remains unchanged.

| Criterion | Evidence |
|---|---|
| US1.1–6 / SC-001 category lifecycle | catalog.test.ts category lifecycle and paging/rename tests; real D1 FK conflict snapshots |
| US2.1–8 / SC-001 book lifecycle | catalog.test.ts CRUD, reassignment, atomic conflict, post-delete absence, generated nonreuse tests |
| US3.1–4 / SC-002 | catalog-seed.test.ts exact six records across four pages; zero-stock/empty/huge-page tests |
| US3.5 / SC-006 | HTTP/restart ledger pending until http-restart.json exists and passes |
| US4.1–7 / SC-003 | catalog-seed.test.ts SQL/smith/trim/description cases; catalog.test.ts punctuation, non-ASCII, dual-field, paging, update/delete tests |
| FR-003–006 / SC-004–005 | catalog-db.test.ts INSERT/UPDATE matrix, complete ordered snapshots including sequences; catalog-extreme.test.ts safe IDs; catalog-validation.test.ts original JSON and Unicode matrix |
| FR-009 | catalog.test.ts exact conflict/error codes, malformed JSON, method/media/ID errors, missing rows, controlled read/count/item/write failures |
| FR-010 | worker.test.ts health/root/unrelated fallback; snapshot-preserving reads |
| SC-007 | vitest-final.log + typecheck.log + independent Wrangler case evidence; no mock substitutes for D1 constraints |

## Evidence semantics

Vitest tests contain explicit fixture matrices, so test count is not the number of assertions/SQL cases. D1 constraints are exercised by the installed Cloudflare runtime, not an in-memory mock. Test files have independent runtimes, demonstrated by exact seed and maximum-ID tests passing alongside ordinary fixture tests. Within a file, tests are serial and delete only registered disposable IDs. No global reset or sequence change occurs.

Every N-*.json file records one real Wrangler negative statement, its exact error/exit, immediate full before/after snapshots and their exit statuses. P-*.json records successful boundaries and generated IDs; check-evidence.mjs validates expected values/unchanged rows/sequences. Seed API state is separate from all mutation probes. Runner logs retain process exit markers; SQL individual status lives in each JSON.

No performance target, authentication, UI, deployment or new entity was added. No source/configuration/dependency outside the approved write scope was changed.
