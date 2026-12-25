// What the owner dashboard gets from /api/manage/*.
import type { Language } from "./languages";
import type { Aftersales, Order, PaymentMethod, ReturnRequest, Theme } from "./types";

export interface ShopSettings {
  name: string;
  slug: string;
  url: string;
  is_published: boolean;
  tagline: string;
  description: string;
  logo: string | null;
  accent: string;
  theme: Theme;
  announcement: string;
  contact_email: string;
  returns_policy: string;
  currency: "USD" | "EUR" | "GBP";
  tax_rate: string;
  reduced_tax_rate: string;
  small_business: boolean;
  prices_include_tax: boolean;
  shipping_fee: string;
  free_shipping_over: string | null;
  accepts_pay_on_delivery: boolean;
  /** For customers who haven't chosen one, and for the owner's emails. */
  language: Language;
  /** ISO code, e.g. "DE". */
  country: string;
  ships_abroad_to: string[];
  shipping_fee_abroad: string;
  offers_pickup: boolean;
  /** Required for pickup. */
  pickup_address: string;
  delivery_days_min: number | null;
  delivery_days_max: number | null;
  payment_methods: PaymentMethod[];
  stripe_account_id: string;
  stripe_ready: boolean;
  plan: "complimentary" | "trialing" | "active" | "past_due" | "cancelled";
  plan_label: string;
  plan_is_current: boolean;
  trial_ends_at: string;
  /** Set while the platform has closed the shop. */
  suspension: { ground_label: string; reason: string } | null;
}

export interface ManagedProduct {
  id: number;
  sku: string;
  name: string;
  slug: string;
  description: string;
  category: number;
  category_name: string;
  price: string;
  compare_at_price: string | null;
  stock: number;
  group: string;
  option: string;
  /** null: like its category. */
  reduced_vat: boolean | null;
  content_amount: string | null;
  content_unit: string;
  /** The uploaded photo; `picture` falls back to image_url. */
  image: string | null;
  image_url: string;
  picture: string;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface ManagedCategory {
  id: number;
  name: string;
  slug: string;
  icon: "electronics" | "clothing" | "home" | "books" | "sports" | "beauty" | "other";
  product_count: number;
  reduced_vat: boolean;
}

export interface ManagedOrder extends Order {
  payment_label: string;
  /** "shop" or "phone" for sales entered by hand, empty for online orders. */
  place: string;
  phone: string;
  /** A code from Platform.carriers, "other" or empty. */
  carrier: string;
  /** What the customer reads the shop in. */
  language: Language;
  discount_code: string | null;
}

export interface Overview {
  days: number;
  current: { revenue: string; orders: number };
  /** The same number of days before that. */
  previous: { revenue: string; orders: number };
  series: { date: string; revenue: string; orders: number }[];
  best_sellers: { name: string; sold: number; revenue: string }[];
  low_stock: { id: number; name: string; option: string; stock: number }[];
  to_ship: number;
  setup: { logo: boolean; products: boolean; payments: boolean; published: boolean };
}

/** An uploaded product list that isn't saved yet, from /api/list. */
export interface ListDraft {
  filename: string;
  columns: { index: number; header: string; samples: string[] }[];
  fields: { name: string; label: string; required: boolean; column: number | null }[];
  missing_fields: string[];
  default_stock: number;
  /** Read from the price column, if it says. */
  currency: "USD" | "EUR" | "GBP" | null;
  suggested_theme: Theme;
  to_add: number;
  to_update: number;
  not_in_list: number;
  problem_count: number;
  problems: { line: number; sku: string; name: string; errors: string[] }[];
  categories: string[];
  /** The first 50 good ones. */
  rows: ListRow[];
}

export interface ListRow {
  line: number;
  is_new: boolean;
  sku: string;
  group: string;
  option: string;
  name: string;
  category: string;
  description: string;
  price: string;
  compare_at_price: string | null;
  stock: number | null;
  image: string;
}

export interface Discount {
  id: number;
  code: string;
  kind: "percent" | "amount";
  value: string;
  minimum_spend: string;
  max_uses: number | null;
  used: number;
  expires_at: string | null;
  is_active: boolean;
}

export interface ManagedReview {
  id: number;
  author: string;
  product_name: string;
  product_slug: string;
  rating: number;
  content: string;
  reply: string;
  is_hidden: boolean;
  created_at: string;
}

export interface Seller {
  legal_name: string;
  representative: string;
  address: string;
  postal_code: string;
  city: string;
  country: string;
  email: string;
  phone: string;
  vat_id: string;
  tax_number: string;
  register_entry: string;
  return_address: string;
  pays_return_shipping: boolean;
}

export interface SellerAnswer extends Seller {
  /** Why invoices can't be made yet. */
  missing: string[];
  warnings: { code: string; message: string }[];
  waiting_invoices: number;
  invoices_made?: number;
}

export interface ManagedReturn extends ReturnRequest {
  order_number: string;
  currency: string;
  suggested_refund: string;
}

export interface ManagedAftersales extends Omit<Aftersales, "returns"> {
  refunded: string;
  refundable: string;
  /** null: there is nothing to give back. */
  refund_method: "card" | "by_hand" | "not_paid" | null;
  returns: ManagedReturn[];
}
