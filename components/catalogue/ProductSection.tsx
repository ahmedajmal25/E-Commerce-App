import { buttonStyles } from "@/components/form/buttonStyles";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import ProductList from "./ProductList";

interface Props {
  title?: string;
  products: Product[];
  more?: { href: string; label: string };
  /** Puts the link after the products, for when they're the page's main list. */
  moreBelow?: boolean;
  className?: string;
}

const ProductSection = ({ title, products, more, moreBelow, className }: Props) =>
  products.length > 0 && (
    <section className={cn("container-shop mt-20", className)}>
      {title && (
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="sign text-2xl sm:text-3xl">{title}</h2>
          {more && !moreBelow && <Link href={more.href} className="link font-medium">{more.label}</Link>}
        </div>
      )}
      <ProductList products={products} />
      {more && moreBelow && (
        <p className="mt-12 text-center">
          <Link href={more.href} className={buttonStyles({ look: "plain" })}>{more.label}</Link>
        </p>
      )}
    </section>
  );

export default ProductSection;
