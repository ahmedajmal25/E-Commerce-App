import { listingHref, PAGE_SIZES, readListing } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import ProductSection from "@/components/catalogue/ProductSection";
import { getCategories, getProducts } from "@/lib/api";
import type { Shop } from "@/lib/types";
import { getTranslations } from "next-intl/server";
import { onceEach, pickDisplay } from "./choices";
import Directory from "./Directory";
import ShopWindow, { WINDOW_SIZE } from "./ShopWindow";

const ROW = 6;
const WORTH_A_SECTION = 3;

const ShelfHome = async ({ shop }: { shop: Shop }) => {
  const [t, categories, featured, sale, newest] = await Promise.all([
    getTranslations("shop"),
    getCategories(),
    getProducts({ featured: "true", page_size: WINDOW_SIZE + 2 * ROW }),
    getProducts({ on_sale: "true", in_stock: "true", page_size: 2 * ROW }),
    getProducts({ page_size: PAGE_SIZES.shelf }),
  ]);
  const inWindow = pickDisplay([...featured.results, ...newest.results], WINDOW_SIZE);

  // With nothing to say or show, the shop simply is its product list.
  if (newest.count && !shop.tagline && !shop.description && !inWindow.length && !featured.count) {
    return <ProductBrowser title={t("common.allProducts")} listing={readListing({})} />;
  }

  const unseen = onceEach(inWindow);
  // Whole rows only; the rest come first further down.
  const pickable = featured.results.filter(({ id }) => !inWindow.some((product) => product.id === id)).length;
  const picks = unseen(featured.results, Math.max(ROW, pickable - (pickable % ROW)), WORTH_A_SECTION);
  const onSale = unseen(sale.results, ROW, WORTH_A_SECTION);
  const others = unseen([...featured.results, ...newest.results]);
  return (
    <>
      <ShopWindow shop={shop} products={inWindow} isEmpty={!newest.count} />
      {categories.length > 1 && (
        <section className="container-shop mt-14" aria-labelledby="directory">
          <h2 id="directory" className="sr-only">{t("shell.categories")}</h2>
          <Directory categories={categories} limit={12} products={[...newest.results, ...featured.results]} />
        </section>
      )}
      <ProductSection title={t("home.picks")} products={picks} />
      <ProductSection
        title={t("home.onSale")}
        products={onSale}
        onDeep
        more={{ href: listingHref({ on_sale: true }), label: t("home.seeSale") }}
      />
      <ProductSection
        title={inWindow.length + picks.length + onSale.length ? t("home.more") : t("common.allProducts")}
        products={others}
        more={{ href: "/products", label: t("home.seeAll", { count: newest.count }) }}
        moreBelow
      />
    </>
  );
};

export default ShelfHome;
