import { useRef, useState } from "react";
import { ApiError, purchase } from "../api";
import type { Book, Purchase, Receipt } from "../types";
import { OrderReceipt } from "./OrderReceipt";

type Props = {
  book: Book;
  customerId: number;
  onPurchased: () => Promise<void>;
};

export function PurchaseForm({
  book,
  customerId,
  onPurchased,
}: Props) {
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const pendingPurchase = useRef<Purchase | null>(null);

  async function submit(retry = false) {
    if (busy) return;

    const request =
      retry && pendingPurchase.current
        ? pendingPurchase.current
        : {
            customerId,
            bookId: book.id,
            qty,
            requestKey: crypto.randomUUID(),
          };

    pendingPurchase.current = request;
    setBusy(true);
    setError("");

    try {
      const result = await purchase(request);
      setReceipt(result);
      pendingPurchase.current = null;
      await onPurchased();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.code}: ${err.message}`);
      } else {
        setError("Network request failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Purchase form">
      <h2>Purchase</h2>

      <label>
        Quantity
        <input
          type="number"
          min="1"
          value={qty}
          disabled={busy || book.stock === 0}
          onChange={(event) => {
            setQty(Number(event.target.value));
            pendingPurchase.current = null;
          }}
        />
      </label>

      <p>
        Estimated total: $
        {((book.price_cents * qty) / 100).toFixed(2)}
      </p>

      <button
        type="button"
        disabled={busy || book.stock === 0 || qty < 1}
        onClick={() => void submit(false)}
      >
        {busy ? "Processing..." : book.stock === 0 ? "Sold Out" : "Buy Now"}
      </button>

      {error && <p role="alert">{error}</p>}

      {error && pendingPurchase.current && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit(true)}
        >
          Retry Same Purchase
        </button>
      )}

      {receipt && <OrderReceipt receipt={receipt} />}
    </section>
  );
}
