import { listingHref } from "@/components/catalogue/listing";
import ProductSection from "@/components/catalogue/ProductSection";
import Directory from "@/components/home/Directory";
import ShopWindow, { WINDOW_SIZE } from "@/components/home/ShopWindow";
import { getCategories, getProducts, getShop } from "@/lib/api";
import type { Product } from "@/lib/types";

const ROW = 4;

/** What's for sale goes in the window first, and photos make the best display. */
const displayValue = ({ stock, group, image }: Product) =>
  (stock || group ? 2 : 0) + (image ? 1 : 0);

const HomePage = async () => {
  const shop = await getShop();
  if (!shop.is_open) return null; // The layout says "opening soon".

  const [categories, featured, sale, newest] = await Promise.all([
    getCategories(),
    getProducts({ featured: "true", page_size: WINDOW_SIZE + 2 * ROW }),
    getProducts({ on_sale: "true", in_stock: "true", page_size: ROW }),
    getProducts({ page_size: WINDOW_SIZE + ROW }),
  ]);

  const inWindow = [...(featured.count ? featured : newest).results]
    .sort((a, b) => displayValue(b) - displayValue(a))
    .slice(0, WINDOW_SIZE);
  // Each product appears once, so a small shop doesn't look like it repeats itself.
  const shown = new Set(inWindow.map(({ id }) => id));
  const notShown = (products: Product[], limit: number) => {
    const rest = products.filter(({ id }) => !shown.has(id)).slice(0, limit);
    rest.forEach(({ id }) => shown.add(id));
    return rest;
  };
  const onSale = notShown(sale.results, ROW);
  const moreFeatured = notShown(featured.results, 2 * ROW);
  const latest = notShown(newest.results, ROW);

  return (
    <>
      <ShopWindow shop={shop} products={inWindow} />
      <Directory categories={categories} />
      <ProductSection
        title="On sale"
        products={onSale}
        more={{ href: listingHref({ on_sale: true }), label: "See everything on sale" }}
      />
      <ProductSection title="Our picks" products={moreFeatured} />
      <ProductSection
        title="New in"
        products={latest}
        more={{ href: "/products", label: "See all products" }}
      />
    </>
  );
};

export default HomePage;
