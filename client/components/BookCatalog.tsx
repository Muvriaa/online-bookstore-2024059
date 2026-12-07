import type { Book } from "../types";
import { BookCard } from "./BookCard";

type Props = {
  books: Book[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

export function BookCatalog({
  books,
  selectedId,
  onSelect,
}: Props) {
  if (books.length === 0) {
    return <p>No books found.</p>;
  }

  return (
    <section aria-label="Book catalog">
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          selected={selectedId === book.id}
          onSelect={() => onSelect(book.id)}
        />
      ))}
    </section>
  );
}
