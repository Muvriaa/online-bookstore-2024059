# Feature Specification: Catalog and Search

**Status:** Approved for planning
**Approved:** 2026-12-01 — student approved the revised read-only scope replacing CRUD and retaining ASCII-only case-insensitive search; implementation tasks T001–T013 approved together on 2026-12-01.
**Feature Directory:** specs/001-catalog-search
**Created:** 2026-11-23
**Revised:** 2026-12-01
**Governance:** Approved constitution v1.0.0
**Input:** Backend read-only catalog/search with the student-approved scope and ASCII-only search clarification. This approved revision replaces the previous CRUD specification; implementation requires separate task approval.

## User Scenarios & Testing

### User Story 1 — Browse books (P1)

As an API consumer, I want to browse the catalog so that I can discover available books without entering a search query.

**Why this priority:** Browsing is the basic catalog discovery capability.

**Independent test:** Request the catalog against a fixed dataset without supplying a search query.

**Acceptance criteria:**
1. Given 45 books, a request without search or pagination parameters returns the first 20 books in ascending book-ID order.
2. Pages 1, 2, and 3 return 20, 20, and 5 books respectively.
3. Across those pages, every book appears exactly once while the dataset remains unchanged.
4. An empty catalog returns a successful response containing an empty list.
5. Books with zero stock remain visible.

### User Story 2 — Search by title or author (P1)

As an API consumer, I want one search input that searches titles and authors so that I can find relevant books without choosing a field.

**Why this priority:** Search provides targeted discovery.

**Independent test:** Compare returned book IDs against known title-only, author-only, both-field, and nonmatching fixtures.

**Acceptance criteria:**
1. A title match includes the book.
2. An author match includes the book.
3. A book matching both fields appears only once.
4. Changing ASCII English letter case does not change the matching results: `Book` and `book` return identical results. Non-ASCII characters match exactly: `É` and `é` are not treated as equivalent.
5. A description-only or category-name-only match does not include a book.
6. No matches returns a successful response containing an empty list.
7. Search results follow the same pagination and ID-ascending ordering as browsing.

### User Story 3 — Control result pages (P2)

As an API consumer, I want predictable pagination so that I can retrieve a manageable number of results.

**Why this priority:** Pagination makes larger catalogs usable.

**Independent test:** Request different page numbers and sizes against an unchanged dataset.

**Acceptance criteria:**
1. Page numbering begins at 1; omitted page defaults to 1.
2. Omitted page size defaults to 20.
3. Page sizes of 1 and 100 are accepted.
4. Page size 101, zero, negative, fractional, and nonnumeric pagination values are rejected.
5. A page beyond the available results returns a successful empty list.
6. Pagination is applied after search filtering and ID-ascending ordering.

### Edge Cases

- Empty catalog and searches with no matches.
- A book matching both title and author.
- Missing, blank, repeated, and oversized query parameters.
- Literal quotes, `%`, and `_` in search text.
- Pagination boundaries and pages beyond the result set.
- Duplicate ISBNs, malformed ISBNs, and missing categories.
- Negative or fractional price and stock values.
- Storage failures must not be reported as successful empty results.

## Requirements

### Functional Requirements

- **FR-001 — Read-only scope:** Provide a backend catalog/search API. Reads MUST NOT modify stored catalog data. This feature MUST NOT provide book or category mutation APIs.
- **FR-002 — Catalog access:** `GET /api/books` MUST return catalog results. Omitting the search parameter MUST browse the catalog.
- **FR-003 — Search:** One search parameter, `q`, MUST search title OR author using literal substring matching. Matching both fields MUST NOT duplicate a book. Description and category name MUST NOT be searched.
- **FR-004 — Case handling:** Search MUST match ASCII English letters case-insensitively (`Book` matches `book`). Non-ASCII characters MUST match exactly. Unicode case folding and additional search behavior MUST NOT be introduced.
- **FR-005 — Query validation:** Retain the existing convention: trim surrounding query whitespace; supplied `q` MUST contain 1–100 Unicode code points. Blank, oversized, repeated supported parameters, and query text containing U+0000 MUST return HTTP 400. Quotes, `%`, and `_` MUST be treated literally.
- **FR-006 — Pagination:** Support `page` and `page_size`, defaulting to 1 and 20. Both MUST be positive safe integers; `page_size` MUST NOT exceed 100. Invalid values MUST return HTTP 400.
- **FR-007 — Ordering:** Filter results first, order by book ID ascending, then paginate. A page beyond available results MUST return an empty list.
- **FR-008 — Results:** Successful collection responses MUST include items, current page, page size, and total matching count. Book items MUST expose ID, category ID/name, ISBN, title, author, description, `price_cents`, and stock.
- **FR-009 — Categories:** Categories MUST be stored in a separate table. Each book MUST reference exactly one existing category. One category MAY contain multiple books.
- **FR-010 — ISBN:** ISBN MUST be required, unique, and a string of exactly 13 ASCII digits. Retain the existing decision not to require checksum validation.
- **FR-011 — Numeric integrity:** `price_cents` and stock MUST be required nonnegative integers. Zero MUST be valid; negative and fractional values MUST be rejected.
- **FR-012 — Required text:** Title and author MUST be required, nonblank strings. Neither MUST be unique; different books MAY share a title, author, or both.
- **FR-013 — Stored-data integrity:** Required fields, ISBN uniqueness, valid category references, and numeric constraints MUST be enforced for stored data. Verification of these rules MUST NOT require adding a public write API.
- **FR-014 — Failures:** Unexpected storage/service failures MUST return an error, not an empty success response. Errors MUST NOT expose credentials, SQL, stack traces, or internal database details.

### Key Entities

- **Book:** ID, category reference, ISBN, title, author, description, `price_cents`, stock.
- **Category:** ID and name; associated with zero or more books.

## Success Criteria

### Measurable Outcomes

- **SC-001:** All 45 books in the pagination fixture are retrievable exactly once across default-sized pages of an unchanged catalog.
- **SC-002:** Every search fixture returns exactly the expected book IDs, with zero duplicate results.
- **SC-003:** Every successful browse/search response is ordered by ascending book ID and contains no more than the requested page size.
- **SC-004:** All specified invalid-query and pagination cases return HTTP 400.
- **SC-005:** All tested duplicate ISBNs, malformed ISBNs, missing category references, missing required values, and negative/fractional numeric values are rejected.
- **SC-006:** Valid records with zero price or stock, and distinct ISBNs sharing titles/authors, are accepted by the data constraints.
- **SC-007:** Catalog data remains unchanged after every browse and search acceptance test.

These are required outcomes, not claims that tests have run. Implementation and acceptance-test results are **Not verified**.

## Scope and Exclusions

**Included:** Backend read-only catalog/search, pagination, deterministic ordering, separate categories, book/category integrity, and local verification.

**Excluded:**
- Storefront or administration UI.
- Book/category creation, editing, or deletion APIs.
- Customers, orders, purchases, and course tables.
- Payment and shipping.
- Semantic search, RAG, and relevance ranking.
- Remote deployment.

## Assumptions and Dependencies

- Verification uses controlled local fixtures; creating fixtures does not authorize a write API.
- Cross-page consistency criteria assume the dataset does not change between requests.
- Retained query conventions come from the existing specification, not new implementation assumptions.
- This revision changes requirements only. It does not authorize code changes or implementation tasks.
- Final specification approval was granted on 2026-12-01. Generated implementation tasks require separate approval before code changes.
