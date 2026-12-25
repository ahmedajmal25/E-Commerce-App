import type { Product } from "@/lib/types";
import { Star } from "lucide-react";

/** Small print below the price: options and rating. */
const ProductNotes = ({ product }: { product: Product }) => (
  <>
    {product.group && <span className="mt-0.5 block text-sm text-ink-soft">Several options</span>}
    {product.rating !== null && (
      <span className="mt-0.5 flex items-center gap-1 text-sm text-ink-soft">
        <Star className="size-3.5 fill-current" aria-hidden />
        <span className="sr-only">Rated</span> {product.rating.toFixed(1)}
        <span className="sr-only">out of 5</span>
      </span>
    )}
  </>
);

export default ProductNotes;
