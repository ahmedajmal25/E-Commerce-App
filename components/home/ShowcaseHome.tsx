import { PAGE_SIZES } from "@/components/catalogue/listing";
import { Caption } from "@/components/catalogue/ProductGallery";
import ProductSection from "@/components/catalogue/ProductSection";
import ProductImage from "@/components/store/ProductImage";
import { getProducts } from "@/lib/api";
import type { Product, Shop } from "@/lib/types";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { onceEach, pickDisplay } from "./choices";

const ShowcaseHome = async ({ shop }: { shop: Shop }) => {
  const [t, featured, newest] = await Promise.all([
    getTranslations("shop.home"),
    getProducts({ featured: "true", page_size: PAGE_SIZES.showcase }),
    getProducts({ page_size: PAGE_SIZES.showcase }),
  ]);
  const [centrepiece] = pickDisplay([...featured.results, ...newest.results], 1);
  const products = onceEach(centrepiece ? [centrepiece] : [])([...featured.results, ...newest.results], PAGE_SIZES.showcase);

  return (
    <>
      <div className="bg-pop-soft">
        <div className="container-shop py-10 text-center lg:py-14">
          {/* The shop's name is already set large above this. */}
          <h1 className={shop.tagline ? "sign mx-auto max-w-5xl text-[clamp(2.5rem,6.5vw,6rem)] leading-[1.02]" : "sr-only"}>
            {shop.tagline || shop.name}
          </h1>
          {shop.description && (
            <p className="mx-auto max-w-[42rem] text-lg whitespace-pre-line not-first:mt-7 lg:text-xl">{shop.description}</p>
          )}
          {!newest.count && <p className="mt-6 text-lg">{t("comeBack")}</p>}
        </div>
      </div>
      {centrepiece && <Centrepiece product={centrepiece} />}
      <ProductSection
        products={products}
        more={{ href: "/products", label: t("seeAll", { count: newest.count }) }}
        moreBelow
        className={centrepiece ? "mt-16 lg:mt-28" : "mt-0"}
      />
    </>
  );
};

const Centrepiece = ({ product }: { product: Product }) => (
  <Link href={`/products/${product.slug}`} className="group block">
    <span className="relative block aspect-[4/5] w-full overflow-hidden sm:aspect-[16/10] lg:aspect-auto lg:h-[80vh]">
      <ProductImage src={product.image} alt="" icon={product.category.icon} sizes="100vw" priority />
    </span>
    <Caption product={product} className="container-shop mt-4" />
  </Link>
);

export default ShowcaseHome;
