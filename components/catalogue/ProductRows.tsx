import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ListProps } from "./ProductGrid";
import QuickAdd, { CartButton } from "./QuickAdd";

/** The catalogue's list: everything needed to pick the right one, without opening it. */
const ProductRows = ({ products, className }: ListProps) => {
  const t = useTranslations("shop");
  // The photo column is only there when something goes in it.
  const hasPhotos = products.some(({ image }) => image);
  return (
    <ul className={cn("overflow-hidden rounded-card border border-line bg-white [&>li:last-child]:border-b-0", className)}>
      {products.map((product) => (
        <li
          key={product.id}
          className="relative flex min-h-16 items-center gap-2 border-b border-line px-2 py-2.5 transition-colors has-[a:hover]:bg-wash min-[23rem]:gap-3 min-[23rem]:px-2.5 sm:gap-5 sm:px-4"
        >
          {hasPhotos && (
            <span className="relative size-14 shrink-0 overflow-hidden rounded-shop sm:size-18">
              {product.image && <ProductImage src={product.image} alt="" icon={product.category.icon} />}
            </span>
          )}
          <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-5">
            <div className="min-w-0 flex-1">
              <Link
                href={`/products/${product.slug}`}
                className="leading-snug font-semibold wrap-anywhere after:absolute after:inset-0 hover:underline"
              >
                {product.name}
                <LinkProgress />
              </Link>
              {product.sku && <p className="text-sm break-all text-ink-soft">{product.sku}</p>}
            </div>
            <p className="text-sm sm:w-28 sm:shrink-0"><Stock product={product} /></p>
          </div>
          <p className="shrink-0 text-right max-sm:max-w-20 sm:w-24 [&>span]:justify-end"><ProductPrice product={product} /></p>
          {/* Above the link, which covers the whole row. */}
          <div className="relative z-10 w-11 shrink-0 sm:w-28">
            {product.group ? (
              <Link href={`/products/${product.slug}`} tabIndex={-1} aria-hidden className="link flex min-h-11 items-center justify-center">
                <ChevronRight className="size-5 sm:hidden" />
                <span className="max-sm:hidden">{t("list.choose")}</span>
              </Link>
            ) : (
              <>
                <CartButton product={product} className="sm:hidden" />
                <div className="max-sm:hidden"><QuickAdd product={product} /></div>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
};

const LOW_STOCK = 5;

const Stock = ({ product: { stock, group } }: { product: Product }) => {
  const t = useTranslations("shop");
  if (group) return <span className="text-ink-soft">{t("common.severalOptions")}</span>;
  if (!stock) return <span className="text-ink-soft">{t("common.soldOut")}</span>;
  return stock <= LOW_STOCK ? <strong className="font-semibold">{t("list.onlyLeft", { count: stock })}</strong> : <span className="text-ink-soft">{t("list.inStock")}</span>;
};

export default ProductRows;
