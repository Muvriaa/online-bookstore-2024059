# Read-only Catalog Verification

Run from repository root after approved tasks.

```sh
npx vitest run
npm run typecheck
node tests/verify-readonly.mjs
```

The new runner must create a verified-unused local persistence directory, apply the existing migration only there, insert separate fixtures, run actual Wrangler --local SQL probes and loopback HTTP checks, and preserve state/evidence. No remote execution or deletion/reset of existing data. Historical verify-local/verify-http scripts contain CRUD assumptions and must not be replayed unchanged.

Required outcomes: 45 books across 20/20/5 pages, literal ASCII-only title/author search, validation boundaries, integrity constraints, zero/nonunique-title positives, error sanitization, mutation rejection, unchanged snapshots and existing GET/health compatibility.

Current execution evidence: [read-only-20261201.md](evidence/read-only-20261201.md). Historical evidence files remain untouched and are not proof of the revised scope.

## Historical execution ledger — superseded scope

The following records are preserved as history only, not current instructions or revised-scope proof.

## Actual implementation setup ledger — 2026-11-24

Implementation approved 2026-11-24 17:03 GMT+8, including both intentional checklist exceptions. requirements.md: 16 items / 14 checked / 2 unchecked; unchanged. Sole writer: implementation subagent. Initial git status was clean. No extension hooks file exists. Prerequisite script succeeded and resolved this feature. No configuration/dependencies/protected documents changed.

T001 inspection: Node v22.20.0 in command environment; installed @cloudflare/vitest-plugin 1.9.0, Vitest 4.1.12, TypeScript 5.9.3, Wrangler 4.166.0. Existing DB binding is available through cloudflare:workers env.DB. applyD1Migrations(db,[{name,queries}]) is exported by cloudflare:test; readD1Migrations is a Node-side plugin export, using Wrangler SQL splitting. The existing ignore file covers node_modules, .wrangler, secrets, coverage and dist. No publishing/Docker/linter/formatter setup detected; ignore/config files untouched. rg is unavailable (inspection exit 127); ordinary reads used instead.

### Baseline execution

Command: `npx vitest run` (repository root), exit 0.


    RUN v4.1.12
    ✓ tests/worker.test.ts (2 tests) 11ms
    Test Files 1 passed (1)
    Tests 2 passed (2)
    Duration 796ms

This is starter baseline evidence only, not feature acceptance.

### T002 runtime probe — BLOCKED on isolation decision

Command: npx vitest run tests/harness.test.ts, exit 1.

    ✓ loads a migration into actual D1 without configuration changes (18ms)
    × checks plugin per-test storage isolation (4ms)
    AssertionError: expected { name: 'harness_probe' } to be null
    Test Files 1 failed (1)
    Tests 1 failed | 1 passed (2)
    Duration 814ms

Actual D1 migration loading, insert/read and UNIQUE rejection succeeded. The next test sees the previous test's table: installed tooling does NOT provide the assumed automatic per-test storage isolation under the current configuration. The installed option schema has no isolatedStorage option. Its declared reset() deletes all attached-binding data; approved T002 explicitly forbids global resets. No reset was called. Probe tables exist only in disposable plugin runtime, not CLI persisted data.

Minimal decision to unblock: authorize test-only scoped cleanup of catalog fixture rows between serial tests (books then categories, without sqlite_sequence changes) and a separate fresh plugin process/file for extreme-ID tests, OR authorize a test-harness configuration change providing fresh independent D1 databases. Neither alternative has been implemented. The failing probe is retained as honest evidence, not changed to a passing assertion. No production/schema implementation started past the failed T002 checkpoint. T003–T036 remain unexecuted; feature acceptance and SQL/restart checks remain Not verified.

Setup-only `npm run typecheck` completed successfully (tsc --noEmit, no diagnostics); this checks unchanged src only, not tests under the current tsconfig. The chained diff check then found a trailing blank line in this ledger, corrected before handoff.

## Resumed implementation — 2026-11-25

The historical T002 blocker above is superseded: the approved tasks already authorize explicitly disposable fixture deletion. No new authority or configuration change was needed. The harness now retains schema across serial tests and deletes only its known owned row; catalog helpers register exact owned IDs, delete books before categories, and never reset tables/sequences or touch CLI seed rows. Harness command `npx vitest run tests/harness.test.ts`: 2/2 pass, exit 0 (13:22:51). Checklist remains 16 total /14 checked /2 intentional authorized exceptions, unchanged.

TDD evidence: foundation initially failed to import the absent migration/validation modules (2 suites, no executed tests; not a constraint-failure claim). After implementation, 4/4 foundational tests passed; added identity tests 3/3 DB tests passed. Category lifecycle red: 404 instead of 201, then 1/1 passed; book CRUD red: 404 instead of 201, then 2/2 passed; browse red: 405 instead of 200, then 3/3 passed; search red: returned IDs [10,11] instead of [10], then all 13 tests passed. Typecheck passed at each recorded implementation checkpoint. Additional comprehensive matrices subsequently expanded coverage; final logs linked below supersede interim totals.

### Actual evidence artifacts

- [Vitest run](evidence/vitest.log), [latest Vitest run](evidence/vitest-final.log), [typecheck](evidence/typecheck.log): actual outputs and exit markers.
- [API migration](evidence/migration-api.log): Wrangler 4.166.0 local migration, exit 0.
- [Exact seed and snapshots](evidence/T029-seed.json), [seed runner](evidence/seed-run-2.log): exact six sample rows and three categories compared, exit 0. Earlier runner syntax failure is retained in [seed-run.log](evidence/seed-run.log); it executed no SQL. No seed rerun into populated state occurred.
- [SQL inventory](evidence/sql-inventory.json): constructed before negative execution; 92 independent negative INSERT/UPDATE/DELETE cases and six successful boundary cases. Explicit C1/I1 cases include both duplicate PKs, unused-category trigger, book/category invalid IDs, generated SQL NULL versus API id:null rejection, Unicode maxima and separate extreme-ID state.
- Each case writes evidence/<case-id>.json with exact CLI command, state, stdout/stderr, immediate exit status, full ordered categories/books/sequence snapshots before and after, snapshot statuses and comparison. Failed cases stop the runner; no state repair or reset. Negative SQL state is separate from API seed state.
- Runtime states: .wrangler/catalog-validation-20261125 (API), .wrangler/catalog-sql-20261125 (SQL disposable fixtures), .wrangler/catalog-extreme-20261125 (extreme IDs only). All were verified absent before selection. Wrangler logging is redirected to repository-local .wrangler/logs and metrics disabled.

SQL inventory execution uses `node tests/sql-cases.mjs negative`, then `node tests/sql-cases.mjs positive`. Each SQL call invokes real Wrangler d1 execute --local. No remote database, public server, configuration/dependency changes, seed deletion or sequence reset is involved.

Additional pre-execution inventory: [sql-extra-inventory.json](evidence/sql-extra-inventory.json) adds eight isolated blob stored-type/NUL-after-maximum negatives (100 negative statements total). The real D1 automated matrix separately covers all JS trim characters on both ends and excluded non-trim code points; SQL affinity is explicitly checked as valid integer storage, not claimed as original JSON type rejection. Dedicated tests/catalog-extreme.test.ts independently verifies exact safe-ID maxima without contaminating ordinary generation tests.

## Verification recovery — 2026-11-25 16:31 GMT+8

Stopped on an existing provider/runtime error as requested. No SQL replay, HTTP startup, migration, reseed, or implementation retry occurred in this recovery.

Executed `node tests/check-evidence.mjs`, capturing output and immediate EXIT marker in [evidence-validation.log](evidence/evidence-validation.log). Exit **1**: AssertionError: SQL-integrity.json. This is a failed assertion, not successful verification.

Inspection of [SQL-integrity.json](evidence/SQL-integrity.json) and sql-positive-run.log identified the underlying command:

~~~sh
npx wrangler d1 execute bookstore-db --local --persist-to .wrangler/catalog-sql-20261125 --command "PRAGMA foreign_key_check; PRAGMA integrity_check" --json
~~~

Actual exit **1**, stdout `{"error":{"text":"not authorized: SQLITE_AUTH"}}`; stderr empty. Before/after snapshot commands each exited 0. The combined command does not establish which PRAGMA was denied; neither integrity result is asserted as passing. No authorization bypass or positive mutation replay was attempted.

No active Wrangler/workerd/verification process was found. Existing negative and positive boundary/nonreuse/extreme records remain intact, but the aggregate validator stops at SQL-integrity before its later runtime/positive assertions. This recovery therefore does not certify all T030–T032 criteria or mark them checked. HTTP/restart artifacts are absent. API state `.wrangler/catalog-validation-20261125` remains untouched; SQL fixture state `.wrangler/catalog-sql-20261125` and extreme state `.wrangler/catalog-extreme-20261125` remain preserved, with no data/sequence reset.

T030–T034 remain open pending authorized resolution of this provider/runtime blocker and remaining verification. T035 skill was read but convergence was not executed after the required stop. T036 remains parent/student review. Counts remain **29 checked / 7 unchecked**. Existing T028 passing Vitest/typecheck and T029 exact seed evidence are retained, not rerun.

## Authorized verification continuation — 2026-11-25

This supersedes the 16:31 recovery classification: SQLITE_AUTH was a local D1 pragma restriction, **not** a model/provider/rate-limit failure. Existing failed SQL-integrity.json and evidence-validation.log remain intact. No migration, seed, mutation replay, reset, code/config change or bypass occurred.

- Separate Wrangler --local commands on .wrangler/catalog-sql-20261125: [foreign_key_check](evidence/diagnostic-foreign_key_check.json) exit 0 / empty results; [integrity_check](evidence/diagnostic-integrity_check.json) exit 1 / `not authorized: SQLITE_AUTH`.
- `node specs/001-catalog-search/evidence/check-evidence-resumed.mjs`: [log](evidence/evidence-validation-resumed.log), EXIT=0. Validates 122 existing records independently, all 100 inventory negatives, exact positive boundaries/sequences/extreme IDs and nonreuse; explicitly excludes original blocked integrity from pass. No SQL mutations executed by this validator.
- `node specs/001-catalog-search/evidence/verify-http-resumed.mjs`: [log](evidence/http-resumed.log), EXIT=0; [complete responses/snapshots](evidence/http-restart-resumed.json). Loopback-only Worker started/stopped twice with .wrangler/catalog-validation-20261125; six exact seed books and category names, page/search/health checks pass. All categories/books/sequence values unchanged after reads and restart. Foreign-key check passes on API state too; integrity_check denial recorded separately, overallPass=false. No reseed.
- Existing final Vitest log actually reports **26 tests / 7 files passed, EXIT=0**, not the stale 21/six count. Typecheck log reports EXIT=0, no diagnostics (existing source-only scope). Neither completed test command was repeated.
- [Read-only convergence assessment and decision](evidence/convergence-resumed.md): T030–T033 verified, T034 partial/blocked, T035 assessment complete with limitations, T036 pending. SC-006 persistence demonstrated; final verification/acceptance remains incomplete.

Official D1 documentation lists PRAGMA quick_check, not full integrity_check: https://developers.cloudflare.com/d1/sql-api/sql-statements/. **Approval required** before changing approved T034/this guide to quick_check plus foreign_key_check with the full-integrity limitation retained. quick_check has not been run, substituted or marked passing. The original future procedure above remains unchanged pending that decision.

## Approved T034 substitution and final review — 2026-11-25

Student approved the supported quick_check + foreign_key_check procedure. This supersedes the prior pending-decision ledger, not its saved failures. Executed `node --check specs/001-catalog-search/evidence/verify-t034-approved.mjs`, then `node specs/001-catalog-search/evidence/verify-t034-approved.mjs`: [runner](evidence/verify-t034-approved.mjs), [log](evidence/T034-approved.log), EXIT=0. The runner invokes installed Wrangler directly, --local only, with repository-local logging and metrics disabled.

- [SQL state](evidence/T034-approved-sql.json): `.wrangler/catalog-sql-20261125`; separate quick_check returns `[{"quick_check":"ok"}]`, foreign_key_check returns `[]`, both exit 0.
- [API state](evidence/T034-approved-api.json): `.wrangler/catalog-validation-20261125`, discovered from http-restart-resumed.json; same separate results/statuses.
- Six full categories/books/sequence snapshot queries exit 0: match preserved prior snapshots, unchanged after each pragma. JSON retains exact commands, stdout/stderr, statuses and assertions. SHA-256 checks confirm six prior result/failure artifacts unchanged.
- No repeated tests, mutations, migrations, seed or restart; prior 26 tests / 7 files and typecheck EXIT=0, 122 validated records including 100 negative SQL cases, and restart evidence were reviewed, not rerun.

Full integrity_check remains unavailable (SQLITE_AUTH), with original evidence preserved. quick_check does not check UNIQUE or index-content consistency. Existing negative SQL/constraint evidence covers UNIQUE enforcement and relevant integrity rules; it does not prove full physical index-content consistency. This is a student-approved verification substitution, not equivalence to a full integrity check.

[Final convergence/code-evidence review](evidence/convergence-final.md): T034 verified, T035 reassessed without new buildable gaps, T036 prepared but pending student acceptance. **35/36 checked; feature not yet accepted.** Historical coverage.md restart-pending entry is superseded by http-restart-resumed.json and this ledger. No code/configuration/scope changes or commit.
