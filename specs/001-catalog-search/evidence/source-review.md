# Source inspection

2026-11-25, sole writer inspection before convergence:

- routes.ts confines new handling to catalog routes; root/health/fallback remain in index.ts. Methods, bodyless 204 and structured errors match contract.
- validation.ts checks original JSON shape/types, unknown/read-only keys, required fields, code-point lengths, trim/NUL, exact safe integers and repeated supported query parameters. Unsupported query fields remain ignored, not newly rejected.
- db.ts binds every data value; dynamic PATCH columns additionally recheck the internal approved whitelist. PATCH uses one UPDATE, not per-field writes or read/merge/write. ISBN/FK conflict handling is exercised against actual D1.
- Count and items share bound literal instr/lower predicates; no LIKE, FTS, description search or stock filter. BigInt offset is compared with actual count before binding.
- Migration includes AUTOINCREMENT, positive safe identity checks, NOT NULL, UNIQUE ISBN, RESTRICT FK, explicit JS-trim character checks, NUL checks and both immutable-ID triggers. Exact SQL runtime evidence verifies enforcement rather than relying on this inspection.
- Seed contains plain category-first inserts copied from sample JSON. No REPLACE/upsert/reset/sequence modification. Extreme IDs run separately.
- Source typecheck covers src only under the preexisting config; tests are executed by Vitest, not claimed as included in tsc.
- No protected config/package/skill/AGENTS/wiki/raw/review/reflection file changed. No commit, remote migration or deployment.

Final convergence and complete direct-SQL/HTTP evidence are separate gates, not implied by this source inspection.
