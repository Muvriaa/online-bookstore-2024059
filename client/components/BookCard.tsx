import type { Book } from "../types";

type Props = {
  book: Book;
  selected: boolean;
  onSelect: () => void;
};

export function BookCard({ book, selected, onSelect }: Props) {
  return (
    <article>
      <h3>{book.title}</h3>
      <p>{book.author}</p>
      <p>${(book.price_cents / 100).toFixed(2)}</p>
      <p>Stock: {book.stock}</p>
      <button type="button" onClick={onSelect}>
        {selected ? "Selected" : "View Details"}
      </button>
    </article>
  );
}
