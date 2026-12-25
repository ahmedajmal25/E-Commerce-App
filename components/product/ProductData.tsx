import type { ProductDetail, Shop } from "@/lib/types";
import { headers } from "next/headers";

/** Tells search engines the price, stock and rating. */
const ProductData = async ({ product, shop }: { product: ProductDetail; shop: Shop }) => {
  const incoming = await headers();
  const protocol = incoming.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  const absolute = (path: string) => new URL(path, `${protocol}://${incoming.get("host")}`).href;
  const { name, option, description, image, sku, price, stock, slug, rating } = product;

  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: option ? `${name}, ${option}` : name,
    sku: sku || undefined,
    description: description || undefined,
    image: image ? absolute(image) : undefined,
    offers: {
      "@type": "Offer",
      url: absolute(`/products/${slug}`),
      price,
      priceCurrency: shop.currency,
      availability: `https://schema.org/${stock ? "InStock" : "OutOfStock"}`,
    },
    aggregateRating: rating.count
      ? { "@type": "AggregateRating", ratingValue: rating.average, reviewCount: rating.count }
      : undefined,
  };
  return (
    <script
      type="application/ld+json"
      // Escaped, so a product called "</script>" can't end the block early.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
};

export default ProductData;
