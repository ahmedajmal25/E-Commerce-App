import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";

export const WINDOW_SIZE = 3;

/** The front of the shop: its colour, what it's about, and a few things on display. */
const ShopWindow = ({ shop, products, isEmpty }: { shop: Shop; products: Product[]; isEmpty: boolean }) => {
  const t = useTranslations("shop");
  return (
    <section
      className="bg-pop text-ink"
      // The display stands on the pavement: the colour stops a little above its feet.
      style={{ backgroundImage: products.length ? "linear-gradient(to top, var(--ground) 3rem, transparent 3rem)" : undefined }}
    >
      <div className="awning" aria-hidden />
      <div className={cn("container-shop grid gap-x-14 gap-y-10 pt-8 lg:pt-10", products.length ? "lg:grid-cols-[5fr_6fr]" : "pb-12 lg:pb-16")}>
        <div className={cn("flex flex-col items-start gap-6", products.length && "lg:self-center lg:pb-28")}>
          <h1 className="sign text-[clamp(2.25rem,4.6vw,4.25rem)]">{shop.tagline || shop.name}</h1>
          {shop.description && (
            <p className="line-clamp-5 max-w-[34rem] text-lg whitespace-pre-line">{shop.description}</p>
          )}
          {products.length > 0 && (
            <Link href="/products" className={cn(buttonStyles(), "min-h-12 px-6 text-lg")}>
              {t("common.seeAllProducts")}
              <LinkProgress />
            </Link>
          )}
          {isEmpty && <p className="text-lg font-semibold">{t("home.comeBack")}</p>}
        </div>
        {products.length > 0 && (
          <ul className={cn("grid items-end gap-3 sm:gap-5", DISPLAY[products.length])}>
            {products.map((product, index) => (
              <li key={product.id} className={cn(products.length === 3 && index === 0 && "max-sm:col-span-2")}>
                <Display product={product} shape={shapeOf(index, products.length)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

const DISPLAY: Record<number, string> = {
  1: "grid-cols-1 sm:max-w-md lg:justify-self-end lg:w-full",
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-[1.35fr_1fr_1fr]",
};

/** The first of three stands taller; on phones it's the wide one above the others. */
function shapeOf(index: number, count: number) {
  if (count === 1) return "aspect-square";
  return count === 3 && index === 0 ? "aspect-[4/5] max-sm:aspect-[4/3]" : "aspect-[4/5]";
}

const Display = ({ product, shape }: { product: Product; shape: string }) => (
  <Link href={`/products/${product.slug}`} className="group block text-ink">
    <span className={cn("relative block overflow-hidden rounded-t-shop", shape)}>
      <ProductImage
        src={product.image}
        alt=""
        icon={product.category.icon}
        sizes="(min-width: 1024px) 30vw, 60vw"
        priority
      />
    </span>
    <span className="block rounded-b-shop border border-t-0 border-line bg-white p-3">
      <span className="line-clamp-2 font-medium group-hover:underline">{product.name}</span>
      <ProductPrice product={product} />
    </span>
    <LinkProgress />
  </Link>
);

export default ShopWindow;
