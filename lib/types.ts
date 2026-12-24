// Money arrives as strings such as "19.99", so no precision is lost.

export interface Shop {
  name: string;
  tagline: string;
  description: string;
  logo: string;
  currency: string;
  tax_rate: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  price: string;
  stock: number;
  image: string;
  category: Category;
}

export interface ProductDetail extends Product {
  sku: string;
  description: string;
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
  subtotal: string;
  tax: string;
  total: string;
}

export interface Order {
  number: string;
  status: "pending" | "paid" | "shipped" | "delivered" | "cancelled";
  status_label: string;
  currency: string;
  subtotal: string;
  tax: string;
  total: string;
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
