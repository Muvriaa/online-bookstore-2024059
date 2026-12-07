import type { Receipt } from "../types";

export function OrderReceipt({
  receipt,
}: {
  receipt: Receipt;
}) {
  return (
    <section aria-label="Order receipt">
      <h2>Purchase Successful</h2>
      <p>Order ID: {receipt.orderId}</p>
      <p>Book ID: {receipt.bookId}</p>
      <p>Quantity: {receipt.qty}</p>
      <p>
        Unit Price: ${(receipt.unitPriceCents / 100).toFixed(2)}
      </p>
      <p>
        Total: ${(receipt.totalCents / 100).toFixed(2)}
      </p>
    </section>
  );
}
