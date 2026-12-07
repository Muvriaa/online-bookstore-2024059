import { useCallback, useEffect, useMemo, useState } from "react";
import { getBooks, searchBooks } from "./api";
import type { Book } from "./types";
import { BookCatalog } from "./components/BookCatalog";
import { BookDetail } from "./components/BookDetail";
import { KeywordSearch } from "./components/KeywordSearch";
import { PurchaseForm } from "./components/PurchaseForm";

export default function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [activeSearch, setActiveSearch] = useState<{
    q: string;
    mode: "like" | "fts";
  }>({ q: "", mode: "like" });

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedId) ?? null,
    [books, selectedId],
  );

  const refreshBooks = useCallback(async () => {
    const result = activeSearch.q
      ? await searchBooks(activeSearch.q, activeSearch.mode)
      : await getBooks();

    setBooks(result);
  }, [activeSearch]);

  useEffect(() => {
    setBusy(true);
    refreshBooks()
      .catch(() => setError("Could not load books."))
      .finally(() => setBusy(false));
  }, [refreshBooks]);

  async function handleSearch(
    q: string,
    mode: "like" | "fts",
  ) {
    setBusy(true);
    setError("");

    try {
      const trimmed = q.trim();

      if (!trimmed) {
        setActiveSearch({ q: "", mode });
        setBooks(await getBooks());
      } else {
        setActiveSearch({ q: trimmed, mode });
        setBooks(await searchBooks(trimmed, mode));
      }

      setSelectedId(null);
    } catch {
      setError("Search failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Online Bookstore</h1>

      <KeywordSearch
        busy={busy}
        onSearch={handleSearch}
      />

      {busy && <p>Loading...</p>}
      {error && <p role="alert">{error}</p>}

      {!busy && (
        <BookCatalog
          books={books}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      )}

      {selectedBook && (
        <>
          <BookDetail book={selectedBook} />

          <PurchaseForm
            book={selectedBook}
            customerId={1}
            onPurchased={refreshBooks}
          />
        </>
      )}
    </main>
  );
}
