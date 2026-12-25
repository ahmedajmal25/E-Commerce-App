import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import ProductLabel, { isSoldOut } from "./ProductLabel";
import ProductNotes from "./ProductNotes";
import { CartButton } from "./QuickAdd";

/** A product on the shelf: its photo, or without one a shelf ticket with its name and price. */
const ProductCard = ({ product, priority }: { product: Product; priority?: boolean }) =>
  product.image ? <PhotoCard product={product} priority={priority} /> : <Ticket product={product} />;

const PhotoCard = ({ product, priority }: { product: Product; priority?: boolean }) => (
  <div className="relative flex flex-1 flex-col overflow-hidden rounded-shop border border-line bg-white text-ink transition-shadow hover:shadow-[0_6px_20px_rgb(0_0_0/0.1)]">
    <Link href={`/products/${product.slug}`} className="group block flex-1">
      <span className="relative block aspect-square overflow-hidden">
        <ProductImage
          src={product.image}
          alt=""
          icon={product.category.icon}
          sizes="(min-width: 1280px) 200px, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
          priority={priority}
        />
        {isSoldOut(product) && <span className="absolute inset-0 bg-white/55" />}
        <span className="absolute top-2 left-2"><ProductLabel product={product} /></span>
      </span>
      <span className="block p-3">
        <span className="block leading-snug font-medium wrap-anywhere group-hover:underline">{product.name}</span>
        <span className="mt-1 block text-lg"><ProductPrice product={product} /></span>
        <ProductNotes product={product} />
      </span>
      <LinkProgress />
    </Link>
    <OverPhoto className="aspect-square"><CartButton product={product} /></OverPhoto>
  </div>
);

/** Covers just the photo, and lets clicks through to it everywhere but on the button. */
export const OverPhoto = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <div className={cn("pointer-events-none absolute inset-x-0 top-0 flex items-end justify-end p-2 [&>*]:pointer-events-auto", className)}>
    {children}
  </div>
);

const Ticket = ({ product }: { product: Product }) => (
  <div className="relative flex flex-1 flex-col">
    <Link
      href={`/products/${product.slug}`}
      className="group flex min-h-44 flex-1 flex-col rounded-shop border border-t-[6px] border-line border-t-brand-edge bg-white p-3.5 text-ink sm:p-4"
    >
      <span className="block leading-snug font-semibold wrap-anywhere group-hover:underline sm:text-lg sm:leading-snug">{product.name}</span>
      <span className="mt-auto block pt-5">
        <ProductLabel product={product} />
        <span className={cn("sign mt-1 block pr-10 text-xl sm:text-2xl [&_s]:text-base", isSoldOut(product) && "text-ink-soft [&_*]:font-normal")}>
          <ProductPrice product={product} />
        </span>
        <ProductNotes product={product} />
      </span>
      <LinkProgress />
    </Link>
    <CartButton product={product} className="absolute right-3 bottom-3" />
  </div>
);

export default ProductCard;
