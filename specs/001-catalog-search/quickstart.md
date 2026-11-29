# Quickstart: Future Catalog Verification

**Current status (2026-11-25): approved implementation and T001–T035 verification executed; T036 student code/evidence acceptance pending.** The dated execution ledgers and linked evidence distinguish actual results from the original future instructions. Latest T034 approval/evidence below supersedes the historical integrity_check blocker; it does not claim full integrity_check equivalence.

See [plan and traceability](plan.md), [model](data-model.md), [API contract](contracts/api.md) and [approved spec](spec.md). Run commands from the repository root. Never use --remote or deploy. Do not modify existing configuration or delete/reset data to make these steps work.

## Prerequisites

- Approved implementation tasks, implemented migrations/0001_catalog.sql and sql/seed.sql, feature tests and installed project dependencies.
- Existing wrangler.jsonc DB binding/bookstore-db and local Wrangler available. If dependencies/tool APIs/configuration block execution, record the blocker and obtain permission for necessary changes; do not rewrite configuration in this planning scope.
- A new dedicated persisted directory beneath the repository. Example below must not already exist. If it exists, select another unused name, rather than removing it. Use the SAME path for seed/API/restart checks. The SQL-only disposable and extreme-ID states below are explicit exceptions; never point the Worker at them. Automated plugin tests use separate isolated DB state and apply migrations in their test setup; they must not assume this CLI seed is present.
- Future destructive lifecycle checks are confined to disposable test fixtures in this explicitly dedicated state; never use personal/remote data or clear the reference seed.

## Future Local Setup Commands

These are future instructions, not commands executed during planning:

~~~sh
STATE="$PWD/.wrangler/catalog-validation-001"
if test -e "$STATE"; then
  printf '%s
' 'STOP: choose a new unused local validation path; do not reset it.'
else
  printf '%s
' 'Fresh path selected; proceed only after implementation approval.'
fi
# Stop here if that path existed. Do not continue automatically.
npx wrangler d1 migrations apply bookstore-db --local --persist-to "$STATE"
npx wrangler d1 execute bookstore-db --local --persist-to "$STATE" --file sql/seed.sql
npx wrangler d1 execute bookstore-db --local --persist-to "$STATE" --command "SELECT * FROM categories ORDER BY id; SELECT * FROM books ORDER BY id;"
~~~

Expected: three exact categories and all six complete sample rows matching data/books.sample.json (including descriptions). Categories inserted first, IDs 1–3 and 1–6 preserved. Seed conflicts must fail visibly, never silently skip/replace. Do not rerun seed on a populated state. If execution fails partway, preserve evidence and investigate; do not reset or assume the whole file rolled back.

## Future Automated Checks

~~~sh
npx vitest run
npm run typecheck
~~~

Expected: real health assertion retained with unchanged payload; obsolete “has not implemented the catalog API yet” / GET books 404 test replaced by successful catalog coverage, not merely deleted without replacement. Tests exercise actual D1 constraints as well as validation units. Typecheck must pass using the current strict ES2022 setup. Capture real exit codes/output; an unavailable tool or plugin failure is blocked/failing, not passing.

Test coverage must include:

- Both full CRUD lifecycles and retrieval after deletion; immutable/generated IDs; permitted category reassignment; nonunique category names/title/author; description default and preserved whitespace.
- Each JSON/null/type/unknown/empty-update/ID/media-type error, all contract statuses, sanitized unexpected DB errors, unsupported methods, missing resources and conflicts.
- Text min/max/one-beyond boundaries measured in code points, astral characters, combining sequences, every JS whitespace character at both ends, NUL in all text/q, numeric bounds/fractions/strings/booleans and safe ID boundaries.
- Failed multi-field PATCH leaves every field unchanged; FK/ISBN conflict paths; reads leave snapshots unchanged.
- Six books once across pages; total independent of page; empty catalog; zero stock visible; huge exact offsets; supported duplicate query parameters and invalid pagination.
- Search SQL/smith, trimmed q, description-only exclusion, literal quotes/%/_, match in both fields once, ASCII-only case behavior, update/delete reflected in later searches.
- Real DB constraints and nonreuse tests, independent from API-only tests. Mock failure injection may verify 500 handling but cannot substitute for actual D1 integrity evidence.

## Future API Smoke Checks and Persistence

Start the implemented Worker using the same local state (loopback only):

~~~sh
npx wrangler dev --local --ip 127.0.0.1 --persist-to "$STATE"
~~~

In another terminal at the repository root:

~~~sh
curl -i 'http://127.0.0.1:8787/api/health'
curl -i 'http://127.0.0.1:8787/api/books?page_size=2&page=1'
curl -i 'http://127.0.0.1:8787/api/books?page_size=2&page=2'
curl -i 'http://127.0.0.1:8787/api/books?page_size=2&page=3'
curl -i 'http://127.0.0.1:8787/api/books?page_size=2&page=4'
curl -i 'http://127.0.0.1:8787/api/books?q=%20sql%20'
curl -i 'http://127.0.0.1:8787/api/books?q=smith'
curl -i 'http://127.0.0.1:8787/api/books?q=normalization'
curl -i 'http://127.0.0.1:8787/api/books?page=9007199254740991&page_size=100'
~~~

Expected IDs/statuses are in the contract. Stop only that local dev process normally, restart it with the same --persist-to path, and reread all rows. Expected: all records and IDs unchanged (SC-006). Do not stop/restart the OpenClaw Gateway or seed again. Capture before/after full-row snapshots, not only row counts.

## T030 Case Construction and Evidence Ledger

Before mutations, T030 constructs the complete case inventory here: assign a unique case ID to every statement below, expand the field/constraint coverage described below into individual INSERT/UPDATE cases in this guide, and validate preconditions, single intended fault, expected outcome and snapshot query against [the model](data-model.md). T031 executes negatives; T032 executes successful boundaries and nonreuse. Setup inserts are separately recorded prerequisites, not evidence of a negative case passing. All cases currently **Not verified**.

Use a new unused repository-local SQL-only path (for example .wrangler/catalog-sql-001), apply the implemented migration and seed exactly once using the setup commands with that path as STATE. Retain the original T029 path for API/restart checks. Never reuse/reset an existing directory. This keeps even unexpectedly successful invalid writes away from the reference API state. Stop affected dependent cases on unexpected results; preserve the state and evidence rather than repairing it. The extreme-ID cases use a third fresh state below.

For EACH case (including setup, runtime probes and positive writes), append a record under the ledger at the end of this guide containing: case ID/task/FR, state path and tool version, exact SQL/CLI command, expected outcome, real stdout/stderr, immediate command exit status, complete ordered categories/books and sequence snapshots before and after, comparison and pass/fail/blocked result. Capture mutation status before the after-snapshot command replaces it (for example run the one command in an if/else and assign rc=$? in its failure branch); keep snapshot command statuses too. Do not label an expected failure a pass without both its actual constraint error and unchanged full rows. For positive cases, compare exact inserted/changed fields and only the expected sequence advancement; counts alone are insufficient. SQL text uses char(0), never literal NUL bytes in files or shell arguments.

## Future Direct SQL: Schema and Runtime Assumptions

Use one local command per investigation, preserving failures. Define this convenience function in the future validation shell only:

~~~sh
sql() { npx wrangler d1 execute bookstore-db --local --persist-to "$STATE" --command "$1"; }
sql "PRAGMA foreign_keys; PRAGMA foreign_key_list(books); PRAGMA table_info(categories); PRAGMA table_info(books); PRAGMA index_list(books); SELECT type,name,sql FROM sqlite_schema WHERE tbl_name IN ('books','categories') ORDER BY type,name;"
sql "SELECT lower('SQL') AS ascii_lower, lower('Ä') AS non_ascii_lower, instr(lower('SQL for Beginners'),lower('sql')) AS literal_position, length('😀') AS astral_length, length('é') AS combining_length, length('a'||char(0)||'b') AS nul_length, instr('a'||char(0)||'b',char(0)) AS nul_position;"
sql "SELECT * FROM categories ORDER BY id; SELECT * FROM books ORDER BY id; SELECT name,seq FROM sqlite_sequence WHERE name IN ('books','categories') ORDER BY name;"
~~~

Expected: foreign_keys=1, category FK with RESTRICT update/delete, category index plus ISBN uniqueness, required defaults/CHECKs/AUTOINCREMENT and both ID triggers visible in schema. Expected lower values sql and Ä; astral length 1, combining length 2; NUL length 1 and position 2 demonstrate why the separate NUL check is mandatory. These runtime assumptions must be tested rather than treated as evidence from documentation. Never turn foreign keys off.

## Future Direct SQL: Negative Writes and Snapshot Invariance

T031 additional explicit cases below run in the fresh seeded SQL-only state. For the unused-category case, first record the setup insert and SELECT, confirm exactly one matching category and zero referencing books, and confirm target ID 101 is absent. Its failure must be the immutable-ID trigger, not FK restriction or a duplicate target. PK duplicate cases use otherwise valid fields and a new book ISBN, isolating PK rejection.

~~~sh
# Setup for N-unused-category; record separately.
sql "INSERT INTO categories(name) VALUES ('Unused trigger fixture');"
sql "SELECT c.*, (SELECT count(*) FROM books b WHERE b.category_id=c.id) AS references_count FROM categories c WHERE name='Unused trigger fixture'; SELECT * FROM categories WHERE id=101;"
# N-category-pk / N-book-pk: expected primary-key rejection, unchanged rows.
sql "INSERT INTO categories(id,name) VALUES (1,'Duplicate PK fixture');"
sql "INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (1,1,'9780000000080','Duplicate PK fixture','Verifier',0,0);"
# N-unused-category: expected trigger rejection independently of FK.
sql "UPDATE categories SET id=101 WHERE name='Unused trigger fixture';"
# N-book-id-zero / N-book-id-negative / N-book-id-unsafe: expected rejection.
sql "INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (0,1,'9780000000081','ID boundary','Verifier',0,0);"
sql "INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (-1,1,'9780000000082','ID boundary','Verifier',0,0);"
sql "INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (9007199254740992,1,'9780000000083','ID boundary','Verifier',0,0);"
~~~

Omitted or SQL NULL INTEGER PRIMARY KEY AUTOINCREMENT inputs generate IDs for both tables: they are NOT database null-rejection cases. Required-field null-rejection cases cover Category.name and all required non-PK Book fields (including explicitly NULL description despite its omission default). API POST/PATCH must separately reject every supplied id property, including JSON null; SQL generation behavior is not an API exception.

Before and after EACH invalid statement below, run the full ordered categories/books SELECT and compare every value. Each invalid statement is expected to fail and leave all rows unchanged; catch/log each command failure separately so later checks still run. Do not join negative mutations into one script whose first failure hides the remaining checks.

~~~sh
sql "INSERT INTO categories(name) VALUES (NULL);"
sql "INSERT INTO categories(name) VALUES ('');"
sql "INSERT INTO categories(name) VALUES (char(9)||'Untrimmed');"
sql "INSERT INTO categories(name) VALUES ('x'||char(0)||'hidden');"
sql "INSERT INTO categories(id,name) VALUES (0,'Invalid identity');"
sql "INSERT INTO categories(id,name) VALUES (9007199254740992,'Unsafe identity');"
sql "INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (999999,'9780000000090','Fixture','Author',1,1);"
sql "INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (1,'9780000000011','Duplicate ISBN','Author',1,1);"
sql "INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (1,'9780000000091','Fixture','Author',-1,1);"
sql "UPDATE books SET title='Must not persist', category_id=999999 WHERE id=1;"
sql "UPDATE books SET title='Must not persist', isbn='9780000000012' WHERE id=1;"
sql "UPDATE books SET stock=2147483648 WHERE id=1;"
sql "UPDATE books SET price_cents=1.5 WHERE id=1;"
sql "UPDATE books SET stock='not-an-integer' WHERE id=1;"
sql "UPDATE books SET isbn='１２３４５６７８９０１２３' WHERE id=1;"
sql "UPDATE books SET isbn='123456789012' WHERE id=1;"
sql "UPDATE books SET description='safe'||char(0)||'hidden' WHERE id=1;"
sql "UPDATE books SET author=NULL WHERE id=1;"
sql "UPDATE books SET id=101 WHERE id=1;"
sql "UPDATE categories SET id=101 WHERE id=1;"
sql "DELETE FROM categories WHERE id=1;"
~~~

Also execute parameterized equivalents in real tests covering both INSERT and UPDATE for every required field and constraint, not just these representative commands. Validate an unused category's ID trigger too, so FK restriction cannot mask a missing trigger. SQL affinity may accept '1' as valid stored integer or 1.0 as integer: do not falsely expect every original SQL numeric string/integral-real literal to fail. Corresponding JSON strings/floats that are not integer values must still be handled according to API type rules.

For direct SQL overlength failures (101 category, 201 title/author, 2001 description):

~~~sh
sql "WITH RECURSIVE s(v) AS (VALUES('x') UNION ALL SELECT v||'x' FROM s WHERE length(v)<101) INSERT INTO categories(name) SELECT v FROM s WHERE length(v)=101;"
sql "WITH RECURSIVE s(v) AS (VALUES('x') UNION ALL SELECT v||'x' FROM s WHERE length(v)<201) UPDATE books SET title=(SELECT v FROM s WHERE length(v)=201) WHERE id=1;"
sql "WITH RECURSIVE s(v) AS (VALUES('x') UNION ALL SELECT v||'x' FROM s WHERE length(v)<201) UPDATE books SET author=(SELECT v FROM s WHERE length(v)=201) WHERE id=1;"
sql "WITH RECURSIVE s(v) AS (VALUES('x') UNION ALL SELECT v||'x' FROM s WHERE length(v)<2001) UPDATE books SET description=(SELECT v FROM s WHERE length(v)=2001) WHERE id=1;"
~~~

If a runtime recursion limit prevents the fixture construction, that is not proof of the column constraint: use a bound long string in a real D1 test instead. Test exact allowed maximums and minimums as successful operations on separate disposable fixtures, including 0 and 2147483647 for both numeric fields, empty description, and positive safe IDs where valid. Test negative and too-large values for both numeric fields, fractional/unsafe FK values, nulls, untrimmed strings with the full W set, NUL hidden after the apparent maximum, and duplicate names allowed. Keep reference sample rows intact; never use snapshot restoration via REPLACE.

## T032 Successful Text, Numeric and Generated-ID Boundaries

Execute each statement separately with the same per-case evidence procedure. These SQL-only fixtures do not change the API seed state. Expected: all inserts succeed, exact code-point lengths and numeric values persist, and duplicate names/title/author remain allowed. P-min and P-null also distinguish omitted versus SQL NULL generated IDs in both entities; record actual generated IDs, not connection-local last_insert_rowid assumptions. ISBNs are distinct 13 ASCII digits. The maximum-text construction uses printable x (no embedded NUL or recursive-depth dependency).

~~~sh
# P-category-min: omitted ID, one code point.
sql "INSERT INTO categories(name) VALUES ('x');"
# P-category-null: SQL NULL ID generates; duplicate name allowed.
sql "INSERT INTO categories(id,name) VALUES (NULL,'x');"
# P-category-text-max: 100 code points.
sql "INSERT INTO categories(name) VALUES (replace(hex(zeroblob(50)),'0','x'));"
# P-book-min: omitted ID, one-code-point title/author, empty default description, numeric minima.
sql "INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (1,'9780000000084','x','x',0,0);"
# P-book-null: SQL NULL ID generates; duplicate title/author and explicit empty description allowed.
sql "INSERT INTO books(id,category_id,isbn,title,author,description,price_cents,stock) VALUES (NULL,1,'9780000000085','x','x','',0,0);"
# P-book-max: title/author 200, description 2000, both numeric maxima.
sql "INSERT INTO books(category_id,isbn,title,author,description,price_cents,stock) VALUES (1,'9780000000086',replace(hex(zeroblob(100)),'0','x'),replace(hex(zeroblob(100)),'0','x'),replace(hex(zeroblob(1000)),'0','x'),2147483647,2147483647);"
sql "SELECT id,length(name) AS name_points FROM categories ORDER BY id; SELECT id,isbn,length(title) AS title_points,length(author) AS author_points,length(description) AS description_points,price_cents,stock FROM books ORDER BY id;"
~~~

### Extreme safe-ID boundaries — separate state only

Explicit IDs here are disposable schema probes, not API creation or authorization to reuse deleted IDs. Select a third NEW unused repository-local STATE (for example .wrangler/catalog-extreme-001), apply migrations only, and do NOT seed it. Run the same schema/FK checks and before/after snapshots. Save the ordinary SQL-state path first and restore it afterwards for nonreuse checks. Never start the Worker or test ordinary generation/nonreuse in the extreme state: even a successful high-ID insert advances AUTOINCREMENT. Do not delete/reset that state or edit sqlite_sequence.

~~~sh
# P-category-id-min / P-book-id-min: fresh tables allow ID 1.
sql "INSERT INTO categories(id,name) VALUES (1,'Safe ID minimum');"
sql "INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (1,1,'9780000000087','Safe ID minimum','Verifier',0,0);"
# P-category-id-max / P-book-id-max: expected exact maximum safe IDs and FK succeed.
sql "INSERT INTO categories(id,name) VALUES (9007199254740991,'Safe ID maximum');"
sql "INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (9007199254740991,9007199254740991,'9780000000088','Safe ID maximum','Verifier',2147483647,2147483647);"
# Cast avoids trusting a tool's numeric rendering alone; retain full snapshots too.
sql "SELECT CAST(id AS TEXT) AS exact_id,name FROM categories ORDER BY id; SELECT CAST(id AS TEXT) AS exact_id,CAST(category_id AS TEXT) AS exact_category_id,isbn FROM books ORDER BY id;"
~~~

Expected exact maximum text: 9007199254740991 for both IDs and the book's category_id. Actual outputs/results: **Not verified**. Return STATE to the ordinary SQL-only path before continuing.

## Future Direct SQL: Generated ID Nonreuse

In dedicated validation state, create two separate disposable categories with generated IDs, record their IDs from ordered SELECT (do not assume across-command last_insert_rowid state), and create a disposable book referring to one. Record all fields/IDs. Delete only the disposable book and recreate a new book with an omitted id and distinct ISBN. Expected: new ID greater than the deleted highest generated book ID. Delete only an unused highest generated disposable category, create another with omitted id, and expect a greater ID. Repeated category names are permitted and can be checked here. Use actual captured IDs in future commands, not blindly assumed numbers:

~~~sh
sql "INSERT INTO categories(name) VALUES ('Nonreuse fixture'); SELECT id,name FROM categories ORDER BY id;"
sql "INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (1,'9780000000099','Nonreuse fixture','Verifier',0,0); SELECT id,isbn FROM books ORDER BY id;"
# After inspecting and recording the generated IDs, execute DELETE ... WHERE id=<recorded disposable ID>,
# then repeat a plain INSERT without id and SELECT to compare. Never delete a seed row.
~~~

Verify SQL-only fixture persistence by reopening that same local state with Wrangler and rereading rows; do not point the Worker at it. Worker restart acceptance uses the original T029 API state as described above. Do not explicitly reinsert deleted IDs or modify sqlite_sequence: old-ID reuse by direct SQL is unauthorized, not a feature guarantee to test by introducing an ID-history ledger.

## Final Integrity Checks — approved substitution 2026-11-25

Run each separately against the preserved SQL and API state, taking full ordered categories/books/sequence snapshots before and after each check:

~~~sh
sql "PRAGMA quick_check;"
sql "PRAGMA foreign_key_check;"
~~~

Expected: quick_check returns ok; foreign_key_check returns no rows. Student approved this supported local-D1 substitute because full integrity_check fails with SQLITE_AUTH. quick_check does not check UNIQUE or index-content consistency. Existing 100 negative SQL cases and constraint evidence cover UNIQUE enforcement and relevant integrity rules, but do not prove full physical index-content consistency. Full integrity_check remains unavailable, not passed. Record actual stdout/stderr, immediate status, state, and unchanged full snapshots. Actual results and retained original failures are linked in the latest ledger below; student acceptance is separate.

## Per-case Execution Ledger (T030–T032)

T030 expands one record per case here before execution; no aggregated pass substitutes for individual evidence.

| Case ID / task / FR | State / tool version | Exact command / expected outcome | Actual stdout + stderr / exit status | Before snapshot / after snapshot (including statuses) | Comparison / result |
|---|---|---|---|---|---|
| All documented cases; expand individually in T030 | Not recorded | Expected only, as above | Not executed | Not captured | **Not verified** |

For long output, use a case-labelled fenced block immediately below its record in this guide. Record real evidence only during separately approved execution; documentation review is not SQL validation evidence.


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
