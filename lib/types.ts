import type { Language } from "./languages";

// Money arrives as strings such as "19.99", so no precision is lost.

export interface Platform {
  name: string;
  /** What a shop costs a month. */
  plan_price: string;
  plan_currency: string;
  trial_days: number;
  demo_payments: boolean;
  carriers: { code: string; name: string }[];
  /** Every ISO code. Use Intl.DisplayNames for the names. */
  countries: string[];
}

/** How a shop is laid out, chosen by its owner. */
export type Theme = "catalogue" | "shelf" | "showcase";

export type PaymentMethod = "card" | "delivery";
/** Orders can also hold how a sale in the shop or by phone is paid. */
export type OrderPayment = PaymentMethod | "cash" | "terminal" | "later" | "transfer";

export interface Shop {
  is_open: true;
  name: string;
  slug: string;
  is_published: boolean;
  tagline: string;
  description: string;
  logo: string;
  /** "#rrggbb" */
  accent: string;
  theme: Theme;
  announcement: string;
  contact_email: string;
  returns_policy: string;
  currency: string;
  tax_rate: string;
  reduced_tax_rate: string;
  /** Delivers to the EU, so shows its notice on the legal guarantee. */
  eu_guarantee: boolean;
  /** Charges no VAT, as small businesses may. */
  small_business: boolean;
  prices_include_tax: boolean;
  shipping_fee: string;
  /** Only for delivery in the shop's own country. */
  free_shipping_over: string | null;
  /** For visitors who haven't chosen a language. */
  language: Language;
  /** ISO code, e.g. "DE". */
  country: string;
  /** ISO codes, the shop's own country first. */
  ships_to: string[];
  shipping_fee_abroad: string;
  offers_pickup: boolean;
  pickup_address: string;
  delivery_days_min: number | null;
  delivery_days_max: number | null;
  /** Empty when the shop can't take orders, e.g. because its plan ended. */
  payment_methods: PaymentMethod[];
}

/** What visitors get before a shop is published. */
export interface ClosedShop {
  is_open: false;
  /** Closed by the platform, not merely unpublished. */
  is_suspended: boolean;
  name: string;
  logo: string;
  accent: string;
  theme: Theme;
  language: Language;
  /** Set once someone has ordered, who must still reach that order. */
  service: Shop | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
}

export interface Product {
  id: number;
  /** Empty when the shop's list had no codes. */
  sku: string;
  name: string;
  slug: string;
  price: string;
  /** The price before a sale. */
  compare_at_price: string | null;
  stock: number;
  image: string;
  category: Category;
  /** Products in the same group are options of one another, such as sizes. */
  group: string;
  option: string;
  /** How much is inside, such as "500 g", or "". */
  content: string;
  /** The price per kilogram, litre or metre, where the law asks for it. */
  unit_price: { price: string; per: string } | null;
  /** Average stars. Only filled in for product lists. */
  rating: number | null;
}

export interface ProductDetail extends Omit<Product, "rating"> {
  description: string;
  options: { option: string; slug: string; stock: number; price: string }[];
  rating: { average: number; count: number; breakdown: Record<string, number> };
}

export interface Page<T> {
  count: number;
  results: T[];
}

export interface Review {
  id: number;
  author: string;
  is_mine: boolean;
  is_verified: boolean;
  /** The shop's answer, or "". */
  reply: string;
  rating: number;
  content: string;
  created_at: string;
  edited_at: string | null;
}

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  display_name: string;
  has_shop: boolean;
  email_confirmed: boolean;
}

export interface CartLine {
  id: number;
  quantity: number;
  subtotal: string;
  available: boolean;
  product: Product;
}

export interface Cart {
  items: CartLine[];
  count: number;
  discount_code: string | null;
  /** Why the code isn't counted right now, or "". */
  discount_problem: string;
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  tax_included: boolean;
  total: string;
  tax_lines: TaxLine[];
  /** How much more to spend for free shipping; null if the shop doesn't offer it. */
  to_free_shipping: string | null;
}

export interface Order {
  number: string;
  status: "pending" | "paid" | "confirmed" | "shipped" | "delivered" | "cancelled";
  status_label: string;
  payment_method: OrderPayment;
  currency: string;
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  tax_included: boolean;
  total: string;
  tax_lines: TaxLine[];
  small_business: boolean;
  delivered_at: string | null;
  note: string;
  /** The customer collects it, so there is no address. "Shipped" then means ready. */
  pickup: boolean;
  pickup_address: string;
  /** Empty if the shop didn't say. */
  carrier_name: string;
  tracking_number: string;
  tracking_url: string;
  shipped_at: string | null;
  refunded_at: string | null;
  email: string;
  /** Empty if they didn't give one. */
  phone: string;
  full_name: string;
  address: string;
  city: string;
  postal_code: string;
  country: string;
  created_at: string;
  paid_at: string | null;
  items: {
    id: number;
    name: string;
    price: string;
    quantity: number;
    subtotal: string;
    image: string;
    slug: string | null;
  }[];
}

/** POST orders/<number>/reorder */
export interface Reorder {
  cart: Cart;
  /** Names of the items that are no longer available. */
  skipped: string[];
}

export interface TaxLine {
  rate: string;
  net: string;
  tax: string;
  gross: string;
}

export interface OrderDocument {
  id: number;
  number: string;
  kind: "invoice" | "credit_note";
  total: string;
  issued_at: string;
}

export interface ReturnRequest {
  id: number;
  status: "requested" | "accepted" | "declined" | "received" | "refunded";
  status_label: string;
  is_withdrawal: boolean;
  reason: string;
  reason_label: string;
  comment: string;
  name: string;
  email: string;
  message: string;
  exemption: string;
  exemption_label: string;
  created_at: string;
  received_at: string | null;
  items: { id: number; order_item_id: number; name: string; quantity: number; restocked: number }[];
}

/** What happens to an order after the sale. */
export interface Aftersales {
  documents: OrderDocument[];
  refunds: { amount: string; method: "card" | "by_hand" | "not_paid"; reason: string; created_at: string }[];
  /** How many of each order item can still be returned, by item id. */
  returnable: Record<string, number>;
  may_return: boolean;
  /** The request would be a legal withdrawal. */
  withdrawal: boolean;
  withdrawal_ends_on: string | null;
  reasons: { code: string; label: string }[];
  returns: ReturnRequest[];
}

export interface CheckoutLegal {
  links: { kind: string; title: string }[];
  consent: string;
  button: string;
  withdraw_url: string;
}

export interface LegalPage {
  kind: "imprint" | "terms" | "privacy" | "withdrawal" | "delivery";
  title: string;
  /** Paragraphs separated by blank lines; headings start with "## ". */
  text: string;
  edited: boolean;
  updated_at: string | null;
}
