# Data Model: Read-only Catalog and Search

Authority: [spec](spec.md), FR-009–FR-013. Existing migration: migrations/0001_catalog.sql, retained unchanged.

Category: id (primary key), name. Book: id (primary key), category_id (required foreign key), isbn (required unique 13 ASCII digits, no checksum), title and author (required nonblank, not unique), description, price_cents and stock (required nonnegative stored integers). Category 1 → zero or more Books; each Book → exactly one valid Category.

Book read output joins category_name; it is not duplicated storage. Stock zero remains visible. No public creation, update or deletion operations. Direct fixture inserts are restricted to owned isolated test databases.

## Retained legacy schema details

The existing schema additionally enforces positive safe integer identities with AUTOINCREMENT and identity triggers; category names 1–100 code points; title/author 1–200; description default empty and maximum 2000; price/stock maximum 2147483647; normalized title/author/name and NUL rejection. FK update/delete is RESTRICT. These are retained existing constraints, not new approved business requirements. Stop if an approved valid case conflicts rather than silently changing requirements or data. SQLite affinity can convert numeric strings to valid stored integers.

Existing six-book sample and seed remain unchanged. The 45-book acceptance fixture is separate. No new entities or migration.
