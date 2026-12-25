import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import ProductCard from "./ProductCard";

export interface ListProps {
  products: Product[];
  className?: string;
  /** How many photos to load first, because they're visible right away. */
  eager?: number;
  /** Part of a page with more on it: the page's main list, or a row that scrolls sideways on phones. */
  section?: "main" | "row";
}

interface Props extends ListProps {
  /** Something to do with each product, shown below it. */
  action?: (product: Product) => React.ReactNode;
}

const ProductGrid = ({ products, className, eager = 0, section, action }: Props) => (
  <ul
    className={cn(
      "gap-x-3 gap-y-8 sm:gap-x-4 lg:gap-x-5 lg:gap-y-10",
      section === "row" ? "scroller md:mx-0 md:grid md:px-0" : "grid grid-cols-2",
      // Sections come in sixes or fours, and only get columns that those fill.
      !section ? "sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
        : products.length % 6 ? "md:grid-cols-4" : "md:grid-cols-3 min-[70rem]:grid-cols-6",
      className
    )}
  >
    {products.map((product, index) => (
      <li key={product.id} className={cn("flex min-w-0 flex-col", section === "row" && "max-md:w-44 max-md:sm:w-52")}>
        <ProductCard product={product} priority={index < eager} />
        {action?.(product)}
      </li>
    ))}
  </ul>
);

export default ProductGrid;
