import { getShop } from "@/lib/api";
import type { Product, Theme } from "@/lib/types";
import ProductGallery from "./ProductGallery";
import ProductGrid from "./ProductGrid";
import ProductRows from "./ProductRows";

interface Props {
  products: Product[];
  className?: string;
  /** How many photos to load first, because they're visible right away. */
  eager?: number;
}

const LISTS: Record<Theme, React.ComponentType<Props>> = {
  catalogue: ProductRows,
  shelf: ProductGrid,
  showcase: ProductGallery,
};

/** Products, the way the shop's theme shows them. */
const ProductList = async (props: Props) => {
  const List = LISTS[(await getShop()).theme];
  return <List {...props} />;
};

export default ProductList;
