export type Book = {
  id: number;
  category_id: number;
  isbn: string;
  title: string;
  author: string;
  description: string;
  price_cents: number;
  stock: number;
  category_name: string;
};

export type Purchase = {
  customerId: number;
  bookId: number;
  qty: number;
  requestKey: string;
};

export type Receipt = {
  orderId: number;
  bookId: number;
  qty: number;
  unitPriceCents: number;
  totalCents: number;
};
