import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { OverPhoto } from "./ProductCard";
import { isSoldOut } from "./ProductLabel";
import { CartButton } from "./QuickAdd";

interface Props {
  products: Product[];
  className?: string;
  eager?: number;
}

/** The showcase's list: photos hung large, or without any, a menu in big letters. */
const ProductGallery = ({ products, className, eager = 0 }: Props) =>
  products.some(({ image }) => image) ? (
    <ul className={cn("grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:gap-x-12 lg:gap-y-20", className)}>
      {products.map((product, index) => (
        <li key={product.id} className="flex min-w-0 flex-col">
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

const Hung = ({ product, priority }: { product: Product; priority: boolean }) => (
  <div className="relative">
    <Link href={`/products/${product.slug}`} className="group block">
      <span className="relative block aspect-[4/5] overflow-hidden">
        <ProductImage
          src={product.image}
          alt=""
          icon={product.category.icon}
          sizes="(min-width: 640px) 50vw, 100vw"
          priority={priority}
        />
      </span>
      <Caption product={product} className="mt-4" />
    </Link>
    <OverPhoto className="aspect-[4/5] sm:p-4"><CartButton product={product} /></OverPhoto>
  </div>
);

/** Between photos, a product without one gets a page of its own colour. */
const Written = ({ product }: { product: Product }) => (
  <div className="relative flex flex-1 flex-col">
    <Link href={`/products/${product.slug}`} className="group flex min-h-72 flex-1 flex-col justify-between gap-10 bg-tile p-6 sm:p-10">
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

export const Caption = ({ product, className }: { product: Product; className?: string }) => (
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
