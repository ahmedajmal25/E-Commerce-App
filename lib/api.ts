// Catalogue reads for server components. Browser code uses lib/client.ts.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Category, ClosedShop, LegalPage, Page, Platform, Product, ProductDetail, Shop, Theme } from "./types";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

export const PAGE_SIZE = 12;

async function get<T>(path: string): Promise<T> {
  // Prices and stock must be current, so nothing is cached between visits.
  const incoming = await headers(); // middleware.ts puts the shop in here.
  const response = await fetch(`${API_URL}/api/${path}`, {
    cache: "no-store",
    headers: {
      "X-Shop": incoming.get("x-shop") ?? "",
      "X-Shop-Preview": incoming.get("x-shop-preview") ?? "",
      "X-Language": incoming.get("x-language") ?? "",
      "Accept-Language": incoming.get("accept-language") ?? "",
    },
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The store API answered ${response.status} for ${path}`);
  return response.json();
}

export const getShop = cache(async () => {
  const [shop, theme] = await Promise.all([get<Shop | ClosedShop>("shop"), getTriedTheme()]);
  return theme ? { ...shop, theme } : shop;
});

/** The theme an owner is trying with ?theme=, already checked by middleware.ts. */
export const getTriedTheme = async () => (await headers()).get("x-shop-theme") as Theme | null;

export const getPlatform = cache(() => get<Platform>("platform"));
export const getCategories = cache(() => get<Category[]>("categories"));
export const getProduct = cache((slug: string) =>
  get<ProductDetail>(`products/${encodeURIComponent(slug)}`)
);

export const getLegalPage = (kind: string) => get<LegalPage>(`legal/${encodeURIComponent(kind)}`);

export function getProducts(filters: Record<string, string | number | boolean | undefined> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return get<Page<Product>>(`products?${params}`);
}

/** Reads ?page= safely: anything odd counts as page 1. */
export function pageNumber(value: string | string[] | undefined) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}
