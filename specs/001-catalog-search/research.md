# Research: Read-only Catalog and Search

Authority: [spec](spec.md), approved 2026-12-01.

Reuse the existing Worker, D1 binding, schema and prepared queries. No new packages. Reject non-GET catalog methods before parsing bodies or accessing storage. Preserve GET compatibility and health.

Literal search uses bound instr(lower(title),lower(?)) OR author predicates; actual tests must prove ASCII-only folding and exact non-ASCII matching. Count and items share predicates and ID ordering. BigInt offsets avoid precision loss for large valid pages.

Schema enforcement remains in the existing migration. Legacy extra limits are documented in data-model.md, not newly introduced requirements. Do not rewrite applied migrations or alter existing data. Test SQL affinity as stored-value semantics, not original JSON types.

Use disposable plugin test data and a fresh CLI persistence directory. Never replay historical CRUD verification scripts into old state. New evidence is separate from historical evidence.
