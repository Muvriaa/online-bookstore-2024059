# Read-only convergence assessment — 2026-11-25

Scope: approved spec, plan, all T001–T036, implementation modules, migration, seed, test files, and saved/new evidence. No implementation or new task execution. Prerequisites succeeded; extensions.yml absent. Checklist 14/16 checked, two explicitly approved exceptions unchanged.

FR-001–FR-010 and all 26 story scenarios were compared with code/test coverage; seven SCs assessed. Six constitution principles and the plan's Worker/D1 architecture, parameter binding, atomic PATCH, literal search, exact paging, isolated seed, and local-only constraints checked. No new business requirement or implementation contradiction identified in this assessment. This is not a clean convergence claim: verification and acceptance remain partial.

| Finding | Type / severity | Source | Evidence | Remaining decision/work |
|---|---|---|---|---|
| F1 | partial / HIGH | T034; SC-005/007 verification gate; Constitution III | diagnostic-integrity_check.json and http-restart-resumed.json: local D1 rejects PRAGMA integrity_check with exit 1, not authorized: SQLITE_AUTH. Foreign-key checks pass separately; restart persistence passes. | Student approval required before revising the approved verification procedure. Do not mark integrity_check passed or bypass D1. |
| F2 | partial / MEDIUM | T036; Constitution II | Code/evidence approval not yet given. | Parent presents evidence and remaining limitation for student review; feature remains incomplete. |

T035 assessment executed with limitations; no new implementation task appended because the requested scope is read-only convergence and remaining work already belongs to T034/T036. No CHG requirement proposal needed: runtime verification limitation is not evidence of a missing business rule.

## Pragma diagnosis

Exact local commands are preserved in diagnostic-foreign_key_check.json and diagnostic-integrity_check.json, both on .wrangler/catalog-sql-20261125. foreign_key_check: exit 0, empty results. integrity_check: exit 1, SQLITE_AUTH. This is a SQLite/D1 authorization restriction, **not a model/provider/rate-limit failure**. Original SQL-integrity.json and evidence-validation.log remain unchanged.

Official Cloudflare D1 documentation: https://developers.cloudflare.com/d1/sql-api/sql-statements/ (retrieved 2026-11-25). The “Compatible PRAGMA statements” section says D1 supports only some SQLite pragmas and documents PRAGMA quick_check for formatting/consistency checks (incorrect records, missing pages, multiply-used/unused sections). integrity_check is not documented as supported; direct installed Wrangler 4.166.0 local execution confirms denial. No claim that quick_check equals full integrity_check. quick_check has NOT been run or substituted.

Smallest blocking question: approve revising T034/quickstart to use documented D1 PRAGMA quick_check plus the already-passing foreign_key_check, explicitly retaining the limitation that full integrity_check is unavailable? If approved, run the revised local check and record its actual result; approval is not itself a pass. Alternatively retain T034 blocked. No config/dependency/auth change is proposed.

## Verified evidence

- Saved vitest-final.log: 7 files, **26 tests passed**, EXIT=0; earlier 21/six count was stale. No Vitest rerun here.
- Saved typecheck.log: tsc --noEmit, EXIT=0, no diagnostics; source-only existing tsconfig scope. No typecheck rerun.
- evidence-validation-resumed.log: 122 existing successful/expected-failure records validated; all 100 inventory negatives accounted for, exact positive text/numeric/default/sequence and extreme precision checked, both nonreuse lifecycles checked. No mutations replayed. Original failed aggregate integrity explicitly excluded as BLOCKED, never silently passed.
- http-resumed.log EXIT=0 and http-restart-resumed.json: 11 HTTP GET responses, six exact book rows and category names across pages, expected search IDs, huge page, health, local process restart, exact before/after categories/books/sequences. Same T029 API state; no reseed. Both local dev instances stopped.
- T030/T031/T032/T033 executed criteria pass. T034 persistence/foreign-key portions pass, full task blocked on integrity pragma. SC-006 demonstrated; SC-007 final gate partial. T035 assessment complete with above findings; T036 parent/student review pending.

Writes in this continuation: feature evidence artifacts plus quickstart/tasks progress only. No source/test/config/schema/seed changes, migration, reset, deployment, commit, remote access or gateway restart.
