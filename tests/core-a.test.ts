import { beforeAll, describe, expect, it } from 'vitest';
import { exports } from 'cloudflare:workers';
import { db, migrate } from './helpers/catalog';

import catalogSchema from '../migrations/0001_catalog.sql?raw';
import coreASchema from '../migrations/0002_purchase.sql?raw';

beforeAll(async () => {
  await migrate(
    catalogSchema.split('-- statement-break'),
    '0001_catalog.sql',
  );

  await migrate(
    coreASchema.split('-- statement-break'),
    '0002_purchase.sql',
  );

  await db.prepare(
    "INSERT INTO categories(id,name) VALUES (1,'Databases')",
  ).run();

  await db.prepare(`
    INSERT INTO customers(id,demo_identifier)
    VALUES
      (1,'demo-student-001'),
      (2,'demo-student-002')
  `).run();

  await db.prepare(`
    INSERT INTO books(
      id,category_id,isbn,title,author,
      description,price_cents,stock
    )
    VALUES(
      1,1,'9780000000011',
      'SQL for Beginners','A. Smith',
      'SQL book',1999,5
    )
  `).run();
});

async function order(
  body: {
    customerId: number;
    bookId: number;
    qty: number;
    requestKey: string;
  },
) {
  return exports.default.fetch(
    'https://test/api/orders',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  );
}

describe('Core A purchase', () => {
  it('creates an atomic order and one pending event', async () => {
    const response = await order({
      customerId: 1,
      bookId: 1,
      qty: 1,
      requestKey: 'vitest-normal-001',
    });

    expect(response.status).toBe(201);

    expect(await response.json()).toEqual({
      orderId: 1,
      bookId: 1,
      qty: 1,
      unitPriceCents: 1999,
      totalCents: 1999,
    });

    const book = await db.prepare(
      'SELECT stock FROM books WHERE id=1',
    ).first<{ stock: number }>();

    expect(book?.stock).toBe(4);

    const rows = await db.prepare(`
      SELECT
        o.id,
        i.quantity,
        i.unit_price_cents,
        e.event_type,
        e.published_at,
        e.processed_at
      FROM orders o
      JOIN order_items i ON i.order_id=o.id
      JOIN order_events e ON e.order_id=o.id
      WHERE o.request_key=?
    `).bind('vitest-normal-001').all();

    expect(rows.results).toHaveLength(1);
    expect(rows.results[0]).toMatchObject({
      quantity: 1,
      unit_price_cents: 1999,
      event_type: 'order.created',
      published_at: null,
      processed_at: null,
    });
  });

  it('replays the same key without another stock decrement', async () => {
    const body = {
      customerId: 1,
      bookId: 1,
      qty: 1,
      requestKey: 'vitest-replay-001',
    };

    const first = await order(body);
    const firstBody = await first.json();

    const afterFirst = await db.prepare(
      'SELECT stock FROM books WHERE id=1',
    ).first<{ stock: number }>();

    const second = await order(body);
    const secondBody = await second.json();

    const afterSecond = await db.prepare(
      'SELECT stock FROM books WHERE id=1',
    ).first<{ stock: number }>();

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(secondBody).toEqual(firstBody);
    expect(afterSecond?.stock).toBe(afterFirst?.stock);

    const count = await db.prepare(`
      SELECT COUNT(*) AS n
      FROM orders
      WHERE request_key=?
    `).bind(body.requestKey).first<{ n: number }>();

    expect(count?.n).toBe(1);
  });

  it('rejects different payload using the same key', async () => {
    const key = 'vitest-conflict-001';

    expect((await order({
      customerId: 1,
      bookId: 1,
      qty: 1,
      requestKey: key,
    })).status).toBe(201);

    const response = await order({
      customerId: 1,
      bookId: 1,
      qty: 2,
      requestKey: key,
    });

    expect(response.status).toBe(409);

    expect(await response.json()).toMatchObject({
      error: {
        code: 'IDEMPOTENCY_CONFLICT',
      },
    });
  });

  it('rejects invalid, missing-customer and missing-book requests', async () => {
    expect((await order({
      customerId: 1,
      bookId: 1,
      qty: 0,
      requestKey: 'invalid-qty',
    })).status).toBe(400);

    expect((await order({
      customerId: 999,
      bookId: 1,
      qty: 1,
      requestKey: 'missing-customer',
    })).status).toBe(404);

    expect((await order({
      customerId: 1,
      bookId: 999,
      qty: 1,
      requestKey: 'missing-book',
    })).status).toBe(404);
  });
});

describe('Core A FTS5', () => {
  it('synchronizes INSERT, UPDATE and DELETE', async () => {
    await db.prepare(`
      INSERT INTO books(
        id,category_id,isbn,title,author,
        description,price_cents,stock
      )
      VALUES(
        999,1,'9780000000999',
        'Temporary FTS Book','Test Author',
        '',1000,1
      )
    `).run();

    let found = await db.prepare(`
      SELECT rowid
      FROM books_fts
      WHERE books_fts MATCH ?
    `).bind('Temporary').all();

    expect(found.results).toHaveLength(1);

    await db.prepare(`
      UPDATE books
      SET title='Renamed Search Book'
      WHERE id=999
    `).run();

    found = await db.prepare(`
      SELECT rowid
      FROM books_fts
      WHERE books_fts MATCH ?
    `).bind('Renamed').all();

    expect(found.results).toHaveLength(1);

    await db.prepare(
      'DELETE FROM books WHERE id=999',
    ).run();

    found = await db.prepare(`
      SELECT rowid
      FROM books_fts
      WHERE books_fts MATCH ?
    `).bind('Renamed').all();

    expect(found.results).toHaveLength(0);
  });
});

describe('Core A concurrency', () => {
  it('passes 20 independent last-copy trials', async () => {
    for (let trial = 1; trial <= 20; trial++) {
      const bookId = 1000 + trial;

      await db.prepare(`
        INSERT INTO books(
          id,category_id,isbn,title,author,
          description,price_cents,stock
        )
        VALUES(?,?,?,?,?,?,?,?)
      `).bind(
        bookId,
        1,
        String(9780000010000 + trial),
        `Concurrency Book ${trial}`,
        'Test Author',
        '',
        1000,
        1,
      ).run();

      const [a, b] = await Promise.all([
        order({
          customerId: 1,
          bookId,
          qty: 1,
          requestKey: `trial-${trial}-a`,
        }),
        order({
          customerId: 2,
          bookId,
          qty: 1,
          requestKey: `trial-${trial}-b`,
        }),
      ]);

      expect([a.status, b.status].sort()).toEqual([201, 409]);

      const stock = await db.prepare(
        'SELECT stock FROM books WHERE id=?',
      ).bind(bookId).first<{ stock: number }>();

      expect(stock?.stock).toBe(0);

      const orders = await db.prepare(`
        SELECT COUNT(*) AS n
        FROM order_items
        WHERE book_id=?
      `).bind(bookId).first<{ n: number }>();

      expect(orders?.n).toBe(1);
    }
  });
});

describe('Core A negative controls', () => {
  it('shows unsafe stock can become negative without CHECK', async () => {
    await db.prepare(`
      CREATE TABLE unsafe_inventory(
        stock INTEGER NOT NULL
      )
    `).run();

    await db.prepare(
      'INSERT INTO unsafe_inventory(stock) VALUES (0)',
    ).run();

    await db.prepare(
      'UPDATE unsafe_inventory SET stock=stock-1',
    ).run();

    const row = await db.prepare(
      'SELECT stock FROM unsafe_inventory',
    ).first<{ stock: number }>();

    expect(row?.stock).toBe(-1);
  });

  it('shows CHECK prevents negative stock', async () => {
    await db.prepare(`
      CREATE TABLE safe_inventory(
        stock INTEGER NOT NULL
          CHECK(stock >= 0)
      )
    `).run();

    await db.prepare(
      'INSERT INTO safe_inventory(stock) VALUES (0)',
    ).run();

    await expect(
      db.prepare(
        'UPDATE safe_inventory SET stock=stock-1',
      ).run(),
    ).rejects.toThrow();

    const row = await db.prepare(
      'SELECT stock FROM safe_inventory',
    ).first<{ stock: number }>();

    expect(row?.stock).toBe(0);
  });
});
