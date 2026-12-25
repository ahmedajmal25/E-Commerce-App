import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Category, Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";

export const HERO_SIZE = 3;

/** The one place where the shop's colour is used at full strength, with a little depth. */
export const STAGE = "border border-brand-line bg-brand bg-linear-to-br from-brand to-brand-glow text-on-brand [&_:focus-visible]:outline-current";

/** Long names, and long German words, need smaller letters. */
export const isLong = (title: string) => title.length > 34 || title.split(/[\s-]+/).some((word) => word.length > 13);

interface Props {
  shop: Shop;
  products: Product[];
  /** Takes the place of the photos when there are none. */
  categories: Category[];
  isEmpty: boolean;
  hasSale: boolean;
}

/** The first thing people see: what the shop is about, next to large photos of what it sells. */
const Hero = ({ shop, products, categories, isEmpty, hasSale }: Props) => {
  const t = useTranslations("shop");
  const title = shop.tagline || shop.name;
  const hasPhotos = products.length > 0;
  return (
    <section className="container-shop grid gap-3 pt-3 lg:grid-cols-12 lg:gap-4 lg:pt-1">
      <div
        className={cn(
          "flex flex-col justify-between gap-8 rounded-card p-6 sm:p-10",
          STAGE,
          hasPhotos ? "lg:col-span-5 lg:min-h-[34rem] xl:p-12" : "lg:col-span-12 lg:flex-row lg:items-center lg:gap-16 lg:p-16"
        )}
      >
        <div className={cn("space-y-5", !hasPhotos && "lg:flex-1")}>
          <h1
            className={cn(
              "sign hyphens-auto",
              isLong(title) ? "text-[clamp(1.75rem,3.2vw,3rem)]" : "text-[clamp(2.5rem,5.2vw,5rem)] leading-[1.02]"
            )}
          >
            {title}
          </h1>
          {shop.description && (
            <p className="line-clamp-5 max-w-[34rem] text-lg leading-relaxed whitespace-pre-line wrap-anywhere">{shop.description}</p>
          )}
          {isEmpty && <p className="text-lg font-semibold">{t("home.comeBack")}</p>}
          {!hasPhotos && !isEmpty && <Buttons hasSale={hasSale} />}
        </div>
        {hasPhotos ? <Buttons hasSale={hasSale} /> : categories.length > 1 && (
          <ul className="flex flex-wrap gap-2.5 lg:flex-1 lg:justify-end">
            {categories.map(({ slug, name }) => (
              <li key={slug} className="max-w-full">
                <Link
                  href={`/categories/${slug}`}
                  className="flex min-h-11 items-center rounded-button border border-current/40 px-4 py-2 leading-tight font-medium wrap-anywhere hover:border-current sm:text-lg"
                >
                  {name}
                  <LinkProgress />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {hasPhotos && (
        <ul className={cn("grid h-80 gap-3 sm:h-[28rem] lg:col-span-7 lg:h-auto lg:gap-4", ARRANGED[products.length])}>
          {products.map((product, index) => (
            <li key={product.id} className={cn("min-h-0 min-w-0", products.length === 3 && index === 0 && "row-span-2")}>
              <Display product={product} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const ARRANGED: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-[1.35fr_1fr] grid-rows-2",
};

const Buttons = ({ hasSale }: { hasSale: boolean }) => {
  const t = useTranslations("shop");
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/products" className={cn(buttonStyles({ look: "inverted" }), "min-h-12 px-6")}>
        {t("common.seeAllProducts")}
        <LinkProgress />
      </Link>
      {hasSale && (
        <Link href="/products?on_sale=true" className="inline-flex min-h-12 items-center rounded-button border border-current/40 px-6 font-semibold hover:border-current">
          {t("home.onSale")}
          <LinkProgress />
        </Link>
      )}
    </div>
  );
};

const Display = ({ product }: { product: Product }) => (
  <Link href={`/products/${product.slug}`} className="group relative block h-full overflow-hidden rounded-card text-ink">
    <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]">
      <ProductImage src={product.image} alt="" icon={product.category.icon} sizes="(min-width: 1024px) 40vw, 60vw" priority />
    </span>
    <span className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-1.25rem)] rounded-shop bg-white px-3 py-2 text-sm leading-snug sm:bottom-4 sm:left-4 sm:px-4 sm:py-2.5 sm:text-base">
      <span className="block truncate font-medium">{product.name}</span>
      <ProductPrice product={product} />
    </span>
    <LinkProgress />
  </Link>
);

export default Hero;
