// What sitemap.xml and robots.txt are written from.
import { headers } from "next/headers";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

export interface ShopSitemap {
  url: string;
  products: { slug: string; updated_at: string }[];
  categories: string[];
}

/** The address this visitor used. */
export async function origin() {
  const incoming = await headers();
  const protocol = incoming.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  return `${protocol}://${incoming.get("host")}`;
}

/** null for shops that aren't open: unpublished, suspended or unknown. */
export async function getSitemap(): Promise<ShopSitemap | null> {
  const response = await fetch(`${API_URL}/api/sitemap`, {
    cache: "no-store",
    headers: { "X-Shop": (await headers()).get("x-shop") ?? "" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The API answered ${response.status} for sitemap`);
  return response.json();
}
