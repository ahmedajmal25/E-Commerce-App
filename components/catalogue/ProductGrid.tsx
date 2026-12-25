import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import ProductCard from "./ProductCard";

interface Props {
  products: Product[];
  className?: string;
  /** How many photos to load first, because they're visible right away. */
  eager?: number;
  /** Something to do with each product, shown below it. */
  action?: (product: Product) => React.ReactNode;
}

const ProductGrid = ({ products, className, eager = 0, action }: Props) => (
  <ul
    className={cn(
      "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6",
      // Tickets carry their own padding, so a page of them can stand closer together.
      products.some(({ image }) => image) ? "gap-x-4 gap-y-8 sm:gap-x-5" : "gap-3 sm:gap-4",
      className
    )}
  >
    {products.map((product, index) => (
      <li key={product.id} className="flex min-w-0 flex-col">
        <ProductCard product={product} priority={index < eager} />
        {action?.(product)}
      </li>
    ))}
  </ul>
);

export default ProductGrid;
