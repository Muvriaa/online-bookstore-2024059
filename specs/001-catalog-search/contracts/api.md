# Read-only Catalog API Contract

Authority: [spec](../spec.md).

GET /api/books returns 200 with {items,page,page_size,total}. Items contain id, category_id, category_name, isbn, title, author, description, price_cents, stock. Retain existing GET /api/books/{id}, /api/categories and /api/categories/{id} compatibility and unchanged root/health/fallback.

Non-GET methods on recognized catalog routes return 405 METHOD_NOT_ALLOWED before request body parsing or storage access. No public writes. Invalid GET IDs return 400; missing valid IDs return 404.

Single q: omitted means browse; otherwise trim, 1–100 Unicode code points, no NUL. Literal substring title OR author; ASCII English case-insensitive, exact non-ASCII; no Unicode folding. Description/category matches excluded. Quotes, percent and underscore are literal. Repeated supported query parameters are invalid.

page/page_size: positive safe integers, defaults 1/20, size maximum 100. Invalid queries return 400. Filter then sort IDs ascending then paginate. Beyond-last pages return empty items and actual matching total.

Errors use {error:{code,message,field?}}; validation code VALIDATION_ERROR with relevant field, missing resource NOT_FOUND, unexpected storage failures INTERNAL_ERROR (500). Never leak internal detail or disguise failures as empty success.
