import { PAGE_SIZES } from "@/components/catalogue/listing";
import ProductSection, { SectionTitle } from "@/components/catalogue/ProductSection";
import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import { getCategories, getProducts } from "@/lib/api";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { onceEach, pickDisplay } from "./choices";
import Directory from "./Directory";
import { isLong, STAGE } from "./Hero";
import ShopFacts from "./ShopFacts";

const ShowcaseHome = async ({ shop }: { shop: Shop }) => {
  const [t, categories, featured, newest] = await Promise.all([
    getTranslations("shop"),
    getCategories(),
    getProducts({ featured: "true", page_size: PAGE_SIZES.showcase }),
    getProducts({ page_size: 48 }),
  ]);
  const everything = [...featured.results, ...newest.results];
  const [centrepiece] = pickDisplay(everything, 1);
  const products = onceEach(centrepiece ? [centrepiece] : [])(everything, PAGE_SIZES.showcase);
  const title = shop.tagline || shop.name;

  return (
    <>
      <div className={cn("border-x-0", STAGE)}>
        <div className={cn("container-shop grid items-end gap-x-16 gap-y-6 py-10 lg:py-16", shop.description && "lg:grid-cols-[2fr_1fr]")}>
          <h1 className={cn("sign hyphens-auto", isLong(title) ? "text-[clamp(2rem,5vw,4.75rem)]" : "text-[clamp(3rem,9vw,8.5rem)] leading-[0.95]")}>
            {title}
          </h1>
          {shop.description && <p className="text-lg leading-relaxed whitespace-pre-line wrap-anywhere">{shop.description}</p>}
          {!newest.count && <p className="text-lg">{t("home.comeBack")}</p>}
        </div>
      </div>
      {centrepiece && <Centrepiece product={centrepiece} />}
      <ProductSection
        products={products}
        more={{ href: "/products", label: t("home.seeAll", { count: newest.count }) }}
        moreBelow
        className="mt-14 lg:mt-24"
      />
      {categories.length > 1 && centrepiece && (
        <section className="container-shop mt-20 lg:mt-28">
          <SectionTitle
            title={t("shell.categories")}
            more={categories.length > 4 ? { href: "/categories", label: t("shell.allCategories", { count: categories.length }) } : undefined}
          />
          <Directory categories={categories.slice(0, 4)} products={newest.results} row />
        </section>
      )}
      <div className="container-shop mt-20 lg:mt-28"><ShopFacts shop={shop} /></div>
    </>
  );
};

/** One photo from edge to edge, with its label in the corner. */
const Centrepiece = ({ product }: { product: Product }) => (
  <Link href={`/products/${product.slug}`} className="group relative block">
    <span className="relative block aspect-[4/5] overflow-hidden sm:aspect-[16/10] lg:aspect-auto lg:h-[min(80vh,56rem)]">
      <ProductImage src={product.image} alt="" icon={product.category.icon} sizes="100vw" priority />
    </span>
    <span className="absolute bottom-0 left-0 max-w-[85%] bg-white px-5 py-4 text-ink sm:px-8 sm:py-6">
      <span className="sign block text-xl wrap-anywhere group-hover:underline sm:text-3xl">{product.name}</span>
      <span className="mt-1 block sm:text-lg"><ProductPrice product={product} /></span>
    </span>
    <LinkProgress />
  </Link>
);

export default ShowcaseHome;
