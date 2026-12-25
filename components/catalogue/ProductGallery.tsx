import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { OverPhoto } from "./ProductCard";
import type { ListProps } from "./ProductGrid";
import ProductLabel, { isSoldOut } from "./ProductLabel";
import { CartButton } from "./QuickAdd";

/** The showcase's list: photos hung large and unevenly, or without any, a menu in big letters. */
const ProductGallery = ({ products, className, eager = 0 }: ListProps) =>
  products.some(({ image }) => image) ? (
    <ul className={cn("grid gap-x-4 gap-y-12 sm:grid-cols-12 lg:gap-x-6 lg:gap-y-20", className)}>
      {products.map((product, index) => (
        <li
          key={product.id}
          className={cn("flex min-w-0 flex-col", index % 4 === 0 || index % 4 === 3 ? "sm:col-span-7" : "sm:col-span-5", "sm:last:odd:col-span-12")}
        >
          {product.image ? <Hung product={product} priority={index < eager} /> : <Written product={product} />}
        </li>
      ))}
    </ul>
  ) : (
    <ul className={cn("border-t border-line", className)}>
      {products.map((product) => (
        <li key={product.id} className="flex items-center gap-4 border-b border-line">
          <Link
            href={`/products/${product.slug}`}
            className="group flex min-w-0 flex-1 flex-col gap-x-10 gap-y-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:py-7"
          >
            <span className={cn("sign min-w-0 text-2xl text-pretty wrap-anywhere decoration-1 underline-offset-8 group-hover:underline sm:text-3xl", isSoldOut(product) && "text-ink-soft")}>
              {product.name}
            </span>
            <span className="flex shrink-0 items-baseline gap-4 text-lg sm:flex-col sm:items-end sm:gap-0">
              <ProductPrice product={product} />
              <Remark product={product} />
            </span>
            <LinkProgress />
          </Link>
          <CartButton product={product} />
        </li>
      ))}
    </ul>
  );

/** All of a row are equally high, whatever their widths. */
const PHOTO = "aspect-[4/5] sm:aspect-auto sm:h-[50vw] sm:max-h-[44rem]";

const Hung = ({ product, priority }: { product: Product; priority: boolean }) => (
  <div className="relative">
    <Link href={`/products/${product.slug}`} className="group block">
      <span className={cn("relative block overflow-hidden", PHOTO)}>
        <ProductImage
          src={product.image}
          alt=""
          icon={product.category.icon}
          sizes="(min-width: 640px) 60vw, 100vw"
          priority={priority}
        />
        <span className="absolute top-3 left-3"><ProductLabel product={product} /></span>
      </span>
      <Caption product={product} className="mt-4" />
    </Link>
    <OverPhoto className={cn(PHOTO, "sm:p-4")}><CartButton product={product} /></OverPhoto>
  </div>
);

/** Between photos, a product without one gets a page of its own colour. */
const Written = ({ product }: { product: Product }) => (
  <div className="relative flex flex-1 flex-col">
    <Link href={`/products/${product.slug}`} className="group flex min-h-48 sm:min-h-72 flex-1 flex-col justify-between gap-10 bg-brand-soft p-6 sm:p-10">
      <span className="sign pr-12 text-3xl text-pretty wrap-anywhere decoration-1 underline-offset-8 group-hover:underline lg:text-5xl">
        {product.name}
      </span>
      <span className="flex items-baseline justify-between gap-4 text-lg">
        <ProductPrice product={product} />
        <Remark product={product} />
      </span>
      <LinkProgress />
    </Link>
    <CartButton product={product} className="absolute top-4 right-4" />
  </div>
);

const Caption = ({ product, className }: { product: Product; className?: string }) => (
  <span className={cn("flex items-baseline justify-between gap-6", className)}>
    <span className="sign min-w-0 text-xl text-pretty wrap-anywhere decoration-1 underline-offset-4 group-hover:underline sm:text-2xl">
      {product.name}
    </span>
    <span className="shrink-0 text-right">
      <ProductPrice product={product} />
      <Remark product={product} />
    </span>
    <LinkProgress />
  </span>
);

const Remark = ({ product }: { product: Product }) => {
  const t = useTranslations("shop.common");
  const text = isSoldOut(product) ? t("soldOut") : product.group && t("severalOptions");
  return text ? <span className="block text-base text-ink-soft">{text}</span> : null;
};

export default ProductGallery;
