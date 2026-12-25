import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import ProductLabel, { isSoldOut } from "./ProductLabel";
import ProductNotes from "./ProductNotes";

/** A product on the shelf: its photo, or without one a shelf ticket with its name and price. */
const ProductCard = ({ product, priority }: { product: Product; priority?: boolean }) =>
  product.image ? <PhotoCard product={product} priority={priority} /> : <Ticket product={product} />;

const PhotoCard = ({ product, priority }: { product: Product; priority?: boolean }) => (
  <Link href={`/products/${product.slug}`} className="group block">
    <span className="relative block aspect-square overflow-hidden rounded-shop">
      <ProductImage
        src={product.image}
        alt=""
        icon={product.category.icon}
        sizes="(min-width: 1344px) 320px, (min-width: 640px) 33vw, 50vw"
        priority={priority}
      />
      {isSoldOut(product) && <span className="absolute inset-0 bg-white/55" />}
      <span className="absolute top-2 left-2"><ProductLabel product={product} /></span>
    </span>
    <span className="mt-3 block font-medium wrap-anywhere group-hover:underline">{product.name}</span>
    <span className="mt-0.5 block"><ProductPrice product={product} /></span>
    <ProductNotes product={product} />
    <LinkProgress />
  </Link>
);

const Ticket = ({ product }: { product: Product }) => (
  <Link
    href={`/products/${product.slug}`}
    className="group flex min-h-44 flex-1 flex-col rounded-shop border-t-[6px] border-brand-edge bg-wash p-3.5 sm:p-5"
  >
    <span className="block leading-snug font-semibold wrap-anywhere group-hover:underline sm:text-lg sm:leading-snug">{product.name}</span>
    <span className="mt-auto block pt-5">
      <ProductLabel product={product} />
      <span className={cn("sign mt-1 block text-2xl sm:text-3xl [&_s]:text-base", isSoldOut(product) && "text-ink-soft [&_*]:font-normal")}>
        <ProductPrice product={product} />
      </span>
      <ProductNotes product={product} />
    </span>
    <LinkProgress />
  </Link>
);

export default ProductCard;
