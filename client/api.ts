import type { Book, Purchase, Receipt } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function json<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json() as any;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? "HTTP_ERROR",
      body?.error?.message ?? "Request failed",
    );
  }

  return body as T;
}

export async function getBooks(): Promise<Book[]> {
  const result = await json<{ items: Book[] }>("/api/books");
  return result.items;
}

export async function searchBooks(
  q: string,
  mode: "like" | "fts",
): Promise<Book[]> {
  const result = await json<{ books: Book[] }>(
    `/api/books/search?q=${encodeURIComponent(q)}&mode=${mode}`,
  );
  return result.books;
}

export function purchase(body: Purchase): Promise<Receipt> {
  return json<Receipt>("/api/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
