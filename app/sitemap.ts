import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSitemap, origin } from "@/lib/sitemap";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await origin();
  if (!(await headers()).get("x-shop")) return [{ url: `${base}/` }, { url: `${base}/register` }];
  const shop = await getSitemap();
  if (!shop) return [];
  return [
    { url: `${shop.url}/` },
    { url: `${shop.url}/products` },
    ...shop.categories.map((slug) => ({ url: `${shop.url}/categories/${slug}` })),
    ...shop.products.map(({ slug, updated_at }) => ({ url: `${shop.url}/products/${slug}`, lastModified: updated_at })),
  ];
}
