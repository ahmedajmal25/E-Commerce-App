import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import Link from "next/link";

const ProductCard = ({ product, priority }: { product: Product; priority?: boolean }) => {
  // Lists only know the stock of a group's first option; another may be available.
  const soldOut = product.stock === 0 && !product.group;
  const label = soldOut ? "Sold out" : product.compare_at_price && "Sale";
  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <span className="relative block aspect-square overflow-hidden rounded-[4px]">
        <ProductImage
          src={product.image}
          alt=""
          icon={product.category.icon}
          sizes="(min-width: 1344px) 320px, (min-width: 640px) 33vw, 50vw"
          priority={priority}
        />
        {soldOut && <span className="absolute inset-0 bg-white/55" />}
        {label && (
          <span
            className={cn(
              "absolute top-2 left-2 rounded-[2px] border px-2 py-0.5 text-sm font-semibold",
              soldOut ? "border-edge bg-white" : "border-brand-edge bg-brand text-on-brand"
            )}
          >
            {label}
          </span>
        )}
      </span>
      <span className="mt-3 block font-medium break-words group-hover:underline">{product.name}</span>
      <span className="mt-0.5 block"><ProductPrice product={product} /></span>
      {product.group && <span className="mt-0.5 block text-sm text-ink-soft">Several options</span>}
      {product.rating !== null && (
        <span className="mt-0.5 flex items-center gap-1 text-sm text-ink-soft">
          <Star className="size-3.5 fill-current" aria-hidden />
          <span className="sr-only">Rated</span> {product.rating.toFixed(1)}
          <span className="sr-only">out of 5</span>
        </span>
      )}
      <LinkProgress />
    </Link>
  );
};

export default ProductCard;
