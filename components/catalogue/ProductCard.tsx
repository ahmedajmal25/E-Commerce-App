import CategoryIcon from "@/components/store/CategoryIcon";
import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import ProductLabel, { isSoldOut } from "./ProductLabel";
import ProductNotes from "./ProductNotes";
import { CartButton } from "./QuickAdd";

/** A product on the shelf: its photo, or without one a card with its name and price. */
const ProductCard = ({ product, priority }: { product: Product; priority?: boolean }) =>
  product.image ? <PhotoCard product={product} priority={priority} /> : <PlainCard product={product} />;

const PhotoCard = ({ product, priority }: { product: Product; priority?: boolean }) => (
  <div className="relative text-ink">
    <Link href={`/products/${product.slug}`} className="group block">
      <span className="relative block aspect-square overflow-hidden rounded-card">
        <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]">
          <ProductImage
            src={product.image}
            alt=""
            icon={product.category.icon}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            priority={priority}
          />
        </span>
        {isSoldOut(product) && <span className="absolute inset-0 bg-white/55" />}
        <span className="absolute top-3 left-3"><ProductLabel product={product} /></span>
      </span>
      <span className="mt-3 block">
        <span className="line-clamp-2 leading-snug font-medium wrap-anywhere group-hover:underline">{product.name}</span>
        <span className="mt-0.5 block"><ProductPrice product={product} /></span>
        <ProductNotes product={product} />
      </span>
      <LinkProgress />
    </Link>
    <OverPhoto className="aspect-square"><CartButton product={product} /></OverPhoto>
  </div>
);

/** Covers just the photo, and lets clicks through to it everywhere but on the button. */
export const OverPhoto = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <div className={cn("pointer-events-none absolute inset-x-0 top-0 flex items-end justify-end p-2.5 sm:p-3 [&>*]:pointer-events-auto", className)}>
    {children}
  </div>
);

const PlainCard = ({ product }: { product: Product }) => (
  <div className="relative flex flex-1 flex-col">
    <Link
      href={`/products/${product.slug}`}
      className="group flex min-h-52 flex-1 flex-col rounded-card border border-line bg-white p-4 text-ink transition-colors hover:border-edge sm:p-5"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-text">
          <CategoryIcon icon={product.category.icon} className="size-5" />
        </span>
        <ProductLabel product={product} />
      </span>
      <span className="mt-4 block text-lg leading-snug font-semibold tracking-tight wrap-anywhere">{product.name}</span>
      <span className="mt-auto block pt-5">
        <span className={cn("block pr-12 text-lg", isSoldOut(product) && "text-ink-soft")}><ProductPrice product={product} /></span>
        <ProductNotes product={product} />
      </span>
      <LinkProgress />
    </Link>
    <CartButton product={product} className="absolute right-3 bottom-3" />
  </div>
);

export default ProductCard;
