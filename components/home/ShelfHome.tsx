import { listingHref, PAGE_SIZES, readListing } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import ProductSection from "@/components/catalogue/ProductSection";
import { getCategories, getProducts } from "@/lib/api";
import type { Shop } from "@/lib/types";
import { onceEach, pickDisplay } from "./choices";
import Directory from "./Directory";
import ShopWindow, { WINDOW_SIZE } from "./ShopWindow";

const ROW = 4;
const WORTH_A_SECTION = 3;

const ShelfHome = async ({ shop }: { shop: Shop }) => {
  const [categories, featured, sale, newest] = await Promise.all([
    getCategories(),
    getProducts({ featured: "true", page_size: WINDOW_SIZE + 2 * ROW }),
    getProducts({ on_sale: "true", in_stock: "true", page_size: 2 * ROW }),
    getProducts({ page_size: PAGE_SIZES.shelf }),
  ]);
  const inWindow = pickDisplay([...featured.results, ...newest.results], WINDOW_SIZE);

  // With nothing to say or show, the shop simply is its product list.
  if (newest.count && !shop.tagline && !shop.description && !inWindow.length && !featured.count) {
    return <ProductBrowser title="All products" listing={readListing({})} />;
  }

  const unseen = onceEach(inWindow);
  const picks = unseen(featured.results, 2 * ROW, WORTH_A_SECTION);
  const onSale = unseen(sale.results, ROW, WORTH_A_SECTION);
  const others = unseen([...featured.results, ...newest.results]);
  return (
    <>
      <ShopWindow shop={shop} products={inWindow} isEmpty={!newest.count} />
      {categories.length > 1 && (
        <section className="container-shop mt-14" aria-labelledby="directory">
          <h2 id="directory" className="sr-only">Categories</h2>
          <Directory categories={categories} limit={12} />
        </section>
      )}
      <ProductSection title="Our picks" products={picks} />
      <ProductSection
        title="On sale"
        products={onSale}
        more={{ href: listingHref({ on_sale: true }), label: "See everything on sale" }}
      />
      <ProductSection
        title={inWindow.length + picks.length + onSale.length ? "More from the shop" : "All products"}
        products={others}
        more={{ href: "/products", label: `See all ${newest.count} products` }}
        moreBelow
      />
    </>
  );
};

export default ShelfHome;
