import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import ProductList from "./ProductList";

interface More {
  href: string;
  label: string;
}

interface Props {
  title?: string;
  products: Product[];
  more?: More;
  /** Puts the link after the products, for when they're the page's main list. */
  moreBelow?: boolean;
  /** On a panel in a light shade of the shop's colour, to stand out from the sections around it. */
  soft?: boolean;
  className?: string;
}

const ProductSection = ({ title, products, more, moreBelow, soft, className }: Props) =>
  products.length > 0 && (
    <section className={cn("container-shop mt-14 lg:mt-20", className)}>
      <div className={cn(soft && "overflow-hidden rounded-card bg-brand-soft p-4 sm:p-8 lg:p-10")}>
        {title && <SectionTitle title={title} more={moreBelow ? undefined : more} />}
        <ProductList products={products} section={moreBelow ? "main" : "row"} />
        {more && moreBelow && (
          <p className="mt-12 text-center">
            <Link href={more.href} className={cn(buttonStyles({ look: "plain" }), "px-7")}>
              {more.label}
              <LinkProgress />
            </Link>
          </p>
        )}
      </div>
    </section>
  );

export const SectionTitle = ({ title, more }: { title: string; more?: More }) => (
  <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 lg:mb-7">
    <h2 className="sign text-2xl sm:text-3xl lg:text-4xl">{title}</h2>
    {more && (
      <Link href={more.href} className="link inline-block py-1.5 font-medium">
        {more.label}
        <LinkProgress />
      </Link>
    )}
  </div>
);

export default ProductSection;
