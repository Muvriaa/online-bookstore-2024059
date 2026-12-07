import type { Book } from "../types";

export function BookDetail({ book }: { book: Book }) {
  return (
    <section aria-label="Book detail">
      <h2>{book.title}</h2>
      <p>Author: {book.author}</p>
      <p>Category: {book.category_name}</p>
      <p>{book.description}</p>
      <p>ISBN: {book.isbn}</p>
      <p>Stock: {book.stock}</p>
    </section>
  );
}
