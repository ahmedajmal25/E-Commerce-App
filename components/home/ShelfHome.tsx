import { listingHref } from "@/components/catalogue/listing";
import ProductSection, { SectionTitle } from "@/components/catalogue/ProductSection";
import { getCategories, getProducts } from "@/lib/api";
import type { Shop } from "@/lib/types";
import { getTranslations } from "next-intl/server";
import { inWholeRows, onceEach, pickDisplay } from "./choices";
import Directory from "./Directory";
import Hero, { HERO_SIZE } from "./Hero";
import ShopFacts from "./ShopFacts";

const ROW = 6;
const CATEGORIES = 6;

const ShelfHome = async ({ shop }: { shop: Shop }) => {
  const [t, categories, featured, sale, newest] = await Promise.all([
    getTranslations("shop"),
    getCategories(),
    getProducts({ featured: "true", page_size: HERO_SIZE + 2 * ROW }),
    getProducts({ on_sale: "true", in_stock: "true", page_size: HERO_SIZE + 2 * ROW }),
    getProducts({ page_size: 48 }), // Enough for a photo of most categories.
  ]);
  const inHero = pickDisplay([...featured.results, ...newest.results], HERO_SIZE);
  const unseen = onceEach(inHero, inWholeRows);
  const picks = unseen(featured.results, 2 * ROW);
  const onSale = unseen(sale.results, ROW);
  const others = unseen(newest.results, 2 * ROW);
  // A small shop shows everything it has, even if some of it was in the hero already.
  const rest = others.length ? others : picks.length ? [] : newest.results.slice(0, ROW);

  const shown = [...inHero, ...picks, ...onSale, ...others].map(({ id }) => id);
  const fresh = newest.results.filter(({ id }) => !shown.includes(id));

  return (
    <>
      <Hero shop={shop} products={inHero} categories={categories} isEmpty={!newest.count} hasSale={sale.count > 0} />
      <div className="container-shop mt-8 lg:mt-10"><ShopFacts shop={shop} /></div>
      {/* Without photos, the hero has them. */}
      {categories.length > 1 && inHero.length > 0 && (
        <section className="container-shop mt-14 lg:mt-20">
          <SectionTitle
            title={t("shell.categories")}
            more={categories.length > CATEGORIES ? { href: "/categories", label: t("shell.allCategories", { count: categories.length }) } : undefined}
          />
          <Directory categories={categories.slice(0, CATEGORIES)} products={[...fresh, ...newest.results]} row />
        </section>
      )}
      <ProductSection title={t("home.picks")} products={picks} />
      <ProductSection
        title={t("home.onSale")}
        products={onSale}
        soft
        more={{ href: listingHref({ on_sale: true }), label: t("home.seeSale") }}
      />
      <ProductSection
        title={others.length ? t("home.more") : t("common.allProducts")}
        products={rest}
        more={newest.count > rest.length ? { href: "/products", label: t("home.seeAll", { count: newest.count }) } : undefined}
        moreBelow
      />
    </>
  );
};

export default ShelfHome;
