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
  /** On a dark band across the page, to stand out from the sections around it. */
  onDeep?: boolean;
  className?: string;
}

const ProductSection = ({ title, products, more, moreBelow, onDeep, className }: Props) =>
  products.length > 0 && (
    <section className={cn("mt-16", onDeep && "bg-deep py-12 text-white [&_:focus-visible]:outline-pop", className)}>
      <div className="container-shop">
        {title && (
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className={cn("sign text-2xl sm:text-3xl", onDeep && "text-pop")}>{title}</h2>
            {more && !moreBelow && <Link href={more.href} className="link font-medium">{more.label}</Link>}
          </div>
        )}
        <ProductList products={products} />
        {more && moreBelow && (
          <p className="mt-12 text-center">
            <Link href={more.href} className={buttonStyles({ look: "plain" })}>{more.label}</Link>
          </p>
        )}
      </div>
    </section>
  );

export default ProductSection;
