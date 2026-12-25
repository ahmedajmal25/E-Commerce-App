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
  name: string;
  logo: string;
  accent: string;
  theme: Theme;
  language: Language;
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
  /** How much more to spend for free shipping; null if the shop doesn't offer it. */
  to_free_shipping: string | null;
}

export interface Order {
  number: string;
  status: "pending" | "paid" | "confirmed" | "shipped" | "delivered" | "cancelled";
  status_label: string;
  payment_method: PaymentMethod;
  currency: string;
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  tax_included: boolean;
  total: string;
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
