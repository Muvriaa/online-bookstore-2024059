CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT CHECK(typeof(id)='integer' AND id BETWEEN 1 AND 9007199254740991), name TEXT NOT NULL CHECK(typeof(name)='text' AND instr(name,char(0))=0 AND length(name) BETWEEN 1 AND 100 AND name=trim(name,char(9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279))));
-- statement-break
CREATE TABLE books (
id INTEGER PRIMARY KEY AUTOINCREMENT CHECK(typeof(id)='integer' AND id BETWEEN 1 AND 9007199254740991),
category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE RESTRICT CHECK(typeof(category_id)='integer' AND category_id BETWEEN 1 AND 9007199254740991),
isbn TEXT NOT NULL UNIQUE CHECK(typeof(isbn)='text' AND instr(isbn,char(0))=0 AND length(isbn)=13 AND isbn NOT GLOB '*[^0-9]*'),
title TEXT NOT NULL CHECK(typeof(title)='text' AND instr(title,char(0))=0 AND length(title) BETWEEN 1 AND 200 AND title=trim(title,char(9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279))),
author TEXT NOT NULL CHECK(typeof(author)='text' AND instr(author,char(0))=0 AND length(author) BETWEEN 1 AND 200 AND author=trim(author,char(9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279))),
description TEXT NOT NULL DEFAULT '' CHECK(typeof(description)='text' AND instr(description,char(0))=0 AND length(description) BETWEEN 0 AND 2000),
price_cents INTEGER NOT NULL CHECK(typeof(price_cents)='integer' AND price_cents BETWEEN 0 AND 2147483647),
stock INTEGER NOT NULL CHECK(typeof(stock)='integer' AND stock BETWEEN 0 AND 2147483647)
);
-- statement-break
CREATE INDEX books_category_id ON books(category_id);
-- statement-break
CREATE TRIGGER categories_immutable_id BEFORE UPDATE OF id ON categories WHEN NEW.id != OLD.id BEGIN SELECT RAISE(ABORT,'immutable category identity'); END;
-- statement-break
CREATE TRIGGER books_immutable_id BEFORE UPDATE OF id ON books WHEN NEW.id != OLD.id BEGIN SELECT RAISE(ABORT,'immutable book identity'); END;
