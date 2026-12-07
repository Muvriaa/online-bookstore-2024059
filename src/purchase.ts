import type { Env } from './catalog/types';
import { CatalogError, errorResponse } from './catalog/errors';

type PurchaseBody = {
  customerId: number;
  bookId: number;
  qty: number;
  requestKey: string;
};

type StoredOrder = {
  orderId: number;
  customerId: number;
  bookId: number;
  qty: number;
  unitPriceCents: number;
};

function positiveInt(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0;
}

function validRequestKey(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function samePurchase(order: StoredOrder, input: PurchaseBody): boolean {
  return order.customerId === input.customerId &&
    order.bookId === input.bookId &&
    order.qty === input.qty;
}

function receipt(order: StoredOrder, status: number): Response {
  return Response.json({
    orderId: order.orderId,
    bookId: order.bookId,
    qty: order.qty,
    unitPriceCents: order.unitPriceCents,
    totalCents: order.qty * order.unitPriceCents,
  }, { status });
}

async function findOrder(
  env: Env,
  requestKey: string,
): Promise<StoredOrder | null> {
  return env.DB.prepare(`
    SELECT
      o.id AS orderId,
      o.customer_id AS customerId,
      i.book_id AS bookId,
      i.quantity AS qty,
      i.unit_price_cents AS unitPriceCents
    FROM orders o
    JOIN order_items i ON i.order_id = o.id
    WHERE o.request_key = ?
    LIMIT 1
  `).bind(requestKey).first<StoredOrder>();
}

async function parsePurchase(request: Request): Promise<PurchaseBody> {
  const contentType =
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();

  if (contentType !== 'application/json') {
    throw new CatalogError(
      400,
      'INVALID_INPUT',
      'Content-Type must be application/json',
    );
  }

  let value: unknown;

  try {
    value = await request.json();
  } catch {
    throw new CatalogError(400, 'INVALID_INPUT', 'Invalid JSON body');
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new CatalogError(400, 'INVALID_INPUT', 'Invalid purchase input');
  }

  const body = value as Record<string, unknown>;
  const allowed = new Set(['customerId', 'bookId', 'qty', 'requestKey']);

  if (Object.keys(body).some((key) => !allowed.has(key))) {
    throw new CatalogError(400, 'INVALID_INPUT', 'Unknown request field');
  }

  if (
    !positiveInt(body.customerId) ||
    !positiveInt(body.bookId) ||
    !positiveInt(body.qty) ||
    !validRequestKey(body.requestKey)
  ) {
    throw new CatalogError(400, 'INVALID_INPUT', 'Invalid purchase input');
  }

  return {
    customerId: body.customerId,
    bookId: body.bookId,
    qty: body.qty,
    requestKey: body.requestKey,
  };
}

async function createPurchase(
  env: Env,
  input: PurchaseBody,
): Promise<Response> {
  const existing = await findOrder(env, input.requestKey);

  if (existing) {
    if (!samePurchase(existing, input)) {
      throw new CatalogError(
        409,
        'IDEMPOTENCY_CONFLICT',
        'Request key belongs to another purchase',
      );
    }

    return receipt(existing, 200);
  }

  const customer = await env.DB.prepare(
    'SELECT id FROM customers WHERE id = ?',
  ).bind(input.customerId).first<{ id: number }>();

  if (!customer) {
    throw new CatalogError(
      404,
      'CUSTOMER_NOT_FOUND',
      'Customer not found',
    );
  }

  const book = await env.DB.prepare(
    'SELECT id, stock FROM books WHERE id = ?',
  ).bind(input.bookId).first<{ id: number; stock: number }>();

  if (!book) {
    throw new CatalogError(404, 'BOOK_NOT_FOUND', 'Book not found');
  }

  if (book.stock < input.qty) {
    throw new CatalogError(
      409,
      'INSUFFICIENT_STOCK',
      `Only ${book.stock} copies available`,
    );
  }

  try {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO orders(customer_id, request_key)
        VALUES (?, ?)
      `).bind(input.customerId, input.requestKey),

      env.DB.prepare(`
        UPDATE books
        SET stock = stock - ?
        WHERE id = ?
      `).bind(input.qty, input.bookId),

      env.DB.prepare(`
        INSERT INTO order_items(
          order_id,
          book_id,
          quantity,
          unit_price_cents
        )
        SELECT
          o.id,
          b.id,
          ?,
          b.price_cents
        FROM orders o
        JOIN books b ON b.id = ?
        WHERE o.request_key = ?
      `).bind(
        input.qty,
        input.bookId,
        input.requestKey,
      ),

      env.DB.prepare(`
        INSERT INTO order_events(order_id, event_type)
        SELECT id, 'order.created'
        FROM orders
        WHERE request_key = ?
      `).bind(input.requestKey),
    ]);
  } catch {
    const committed = await findOrder(env, input.requestKey);

    if (committed) {
      if (!samePurchase(committed, input)) {
        throw new CatalogError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Request key belongs to another purchase',
        );
      }

      return receipt(committed, 200);
    }

    const currentBook = await env.DB.prepare(
      'SELECT stock FROM books WHERE id = ?',
    ).bind(input.bookId).first<{ stock: number }>();

    if (!currentBook) {
      throw new CatalogError(404, 'BOOK_NOT_FOUND', 'Book not found');
    }

    if (currentBook.stock < input.qty) {
      throw new CatalogError(
        409,
        'INSUFFICIENT_STOCK',
        `Only ${currentBook.stock} copies available`,
      );
    }

    throw new CatalogError(
      500,
      'INTERNAL_ERROR',
      'Purchase could not be completed',
    );
  }

  const created = await findOrder(env, input.requestKey);

  if (!created) {
    throw new CatalogError(
      500,
      'INTERNAL_ERROR',
      'Purchase could not be completed',
    );
  }

  return receipt(created, 201);
}

export async function purchase(
  request: Request,
  env: Env,
): Promise<Response | null> {
  const url = new URL(request.url);

  if (url.pathname !== '/api/orders') return null;

  try {
    if (request.method !== 'POST') {
      throw new CatalogError(
        405,
        'METHOD_NOT_ALLOWED',
        'Method not allowed',
      );
    }

    if (env.WRITES_ENABLED?.toLowerCase() === 'false') {
      throw new CatalogError(
        403,
        'WRITES_DISABLED',
        'Purchases are disabled',
      );
    }

    const input = await parsePurchase(request);
    return await createPurchase(env, input);
  } catch (error) {
    return errorResponse(error);
  }
}
