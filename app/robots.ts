import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSitemap, origin } from "@/lib/sitemap";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const isShop = Boolean((await headers()).get("x-shop"));
  if (!isShop) {
    return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/start"] } };
  }
  const sitemap = await getSitemap();
  // Shops that aren't open have nothing for search engines.
  if (!sitemap) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/cart", "/checkout", "/orders", "/profile", "/api/"] },
    sitemap: `${await origin()}/sitemap.xml`,
  };
}
