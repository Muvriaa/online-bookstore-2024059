CREATE TABLE customers (
  id INTEGER PRIMARY KEY
    CHECK(typeof(id)='integer' AND id > 0),
  demo_identifier TEXT NOT NULL UNIQUE
);

-- statement-break

CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL
    REFERENCES customers(id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  request_key TEXT NOT NULL UNIQUE,

  created_at TEXT NOT NULL
    DEFAULT CURRENT_TIMESTAMP
);

-- statement-break

CREATE TABLE order_items (
  order_id INTEGER NOT NULL
    REFERENCES orders(id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  book_id INTEGER NOT NULL
    REFERENCES books(id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  quantity INTEGER NOT NULL
    CHECK(typeof(quantity)='integer' AND quantity > 0),

  unit_price_cents INTEGER NOT NULL
    CHECK(typeof(unit_price_cents)='integer' AND unit_price_cents >= 0),

  PRIMARY KEY (order_id, book_id)
);

-- statement-break

CREATE TABLE order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  order_id INTEGER NOT NULL
    REFERENCES orders(id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  event_type TEXT NOT NULL,

  created_at TEXT NOT NULL
    DEFAULT CURRENT_TIMESTAMP,

  published_at TEXT,
  processed_at TEXT,

  UNIQUE (order_id, event_type)
);

-- statement-break

CREATE INDEX idx_orders_customer
ON orders(customer_id);

-- statement-break

CREATE INDEX idx_order_items_book
ON order_items(book_id);

-- statement-break

CREATE VIRTUAL TABLE books_fts USING fts5(
  title,
  author,
  content='books',
  content_rowid='id'
);

-- statement-break

CREATE TRIGGER books_fts_ai
AFTER INSERT ON books
BEGIN
  INSERT INTO books_fts(rowid, title, author)
  VALUES (new.id, new.title, new.author);
END;

-- statement-break

CREATE TRIGGER books_fts_ad
AFTER DELETE ON books
BEGIN
  INSERT INTO books_fts(
    books_fts,
    rowid,
    title,
    author
  )
  VALUES (
    'delete',
    old.id,
    old.title,
    old.author
  );
END;

-- statement-break

CREATE TRIGGER books_fts_au
AFTER UPDATE OF title, author ON books
BEGIN
  INSERT INTO books_fts(
    books_fts,
    rowid,
    title,
    author
  )
  VALUES (
    'delete',
    old.id,
    old.title,
    old.author
  );

  INSERT INTO books_fts(rowid, title, author)
  VALUES (new.id, new.title, new.author);
END;

-- statement-break

INSERT INTO books_fts(books_fts)
VALUES ('rebuild');
