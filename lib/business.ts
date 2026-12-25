// What backend/business answers, and who may see what.
export type Role = "owner" | "manager" | "helper";

export interface ManagedShopRef {
  id: number;
  name: string;
  slug: string;
  role: Role;
  role_label: string;
  current: boolean;
}

const RANK: Record<Role, number> = { helper: 0, manager: 1, owner: 2 };

export function mayAs(role: Role, needed: Role) {
  return RANK[role] >= RANK[needed];
}

export interface Customer {
  id: number;
  email: string;
  name: string;
  orders: number;
  /** null for helpers. */
  total_spent: string | null;
  last_order: string;
  note: string;
}

export interface CustomerDetail extends Customer {
  order_list: { number: string; status: string; status_label: string; total: string; currency: string; created_at: string }[];
}

export interface Staff {
  members: { id: number; email: string; name: string; role: Role; since: string }[];
  invitations: { id: number; email: string; role: Role; sent_at: string }[];
}

export interface StockChange {
  id: number;
  product_name: string;
  change: number;
  stock_after: number;
  reason: string;
  reason_label: string;
  order: string | null;
  by: string;
  note: string;
  created_at: string;
}

export interface OrderEvent {
  id: number;
  kind: string;
  label: string;
  by: string;
  is_mine: boolean;
  text: string;
  created_at: string;
}

export interface PackingList {
  orders: {
    number: string;
    full_name: string;
    pickup: boolean;
    address: string;
    postal_code: string;
    city: string;
    country: string;
    note: string;
    items: { name: string; quantity: number }[];
  }[];
  products: { name: string; sku: string; quantity: number }[];
}

export interface TrackingResult {
  columns: { index: number; header: string }[];
  fields: { name: string; label: string; required: boolean; column: number | null }[];
  ready: { line: number; number: string; full_name: string; tracking_number: string; carrier: string }[];
  problems: { line: number; number: string; problem: string }[];
  shipped?: string[];
  failed?: { number: string; problem: string }[];
}

export interface OrderTotal {
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  total: string;
  tax_included: boolean;
  currency: string;
}

export interface MoneyRow {
  orders: number;
  sales: string;
  refunds: string;
  revenue: string;
  tax: string;
}

export interface Report {
  from: string;
  to: string;
  currency: string;
  current: MoneyRow & { shipping: string; discounts: string };
  previous: MoneyRow;
  unpaid: { orders: number; total: string };
  days: (MoneyRow & { date: string })[];
  products: { name: string; quantity: number; amount: string }[];
  categories: { name: string; quantity: number; amount: string }[];
  countries: (MoneyRow & { code: string; name: string })[];
  payments: (MoneyRow & { method: string; name: string })[];
  vat: { rate: string; net: string; tax: string; gross: string }[];
}

/** For requests that must only count once, however often the button is pressed. */
export function newId() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)
  );
}
