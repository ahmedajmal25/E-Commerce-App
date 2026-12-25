import type { Theme } from "@/lib/types";

// A product list is described entirely by its address, so it can be shared,
// bookmarked and reached with the back button.

export const SORTS = {
  newest: "Newest first",
  price: "Price, low to high",
  "-price": "Price, high to low",
  rating: "Best rated",
  name: "Name, A to Z",
} as const;

export type Sort = keyof typeof SORTS;

/** Long lists are looked things up in, so those start out in order. */
export const DEFAULT_SORT: Record<Theme, Sort> = {
  catalogue: "name",
  shelf: "newest",
  showcase: "newest",
};

export const PAGE_SIZES: Record<Theme, number> = { catalogue: 48, shelf: 24, showcase: 12 };

export interface Listing {
  /** A category's slug, or "" for all of them. */
  category: string;
  query: string;
  /** "" for the theme's own order. */
  sort: Sort | "";
  in_stock: boolean;
  on_sale: boolean;
  page: number;
}

export type SearchParams = Record<string, string | string[] | undefined>;

export function readListing(params: SearchParams, category = ""): Listing {
  const first = (name: string) => [params[name] ?? ""].flat()[0].trim();
  const sort = first("sort");
  const page = Number(first("page"));
  return {
    category,
    query: first("query"),
    sort: Object.hasOwn(SORTS, sort) ? (sort as Sort) : "",
    in_stock: first("in_stock") === "true",
    on_sale: first("on_sale") === "true",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function listingHref(listing: Partial<Listing>) {
  const { category, query, sort, in_stock, on_sale, page } = listing;
  const params = new URLSearchParams();
  if (query) params.set("query", query);
  if (sort) params.set("sort", sort);
  if (in_stock) params.set("in_stock", "true");
  if (on_sale) params.set("on_sale", "true");
  if (page && page > 1) params.set("page", String(page));
  const path = category ? `/categories/${category}` : "/products";
  return params.size ? `${path}?${params}` : path;
}
