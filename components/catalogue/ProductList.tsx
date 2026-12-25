import { getShop } from "@/lib/api";
import type { Theme } from "@/lib/types";
import ProductGallery from "./ProductGallery";
import ProductGrid, { type ListProps } from "./ProductGrid";
import ProductRows from "./ProductRows";

const LISTS: Record<Theme, React.ComponentType<ListProps>> = {
  catalogue: ProductRows,
  shelf: ProductGrid,
  showcase: ProductGallery,
};

/** Products, the way the shop's theme shows them. */
const ProductList = async (props: ListProps) => {
  const List = LISTS[(await getShop()).theme];
  return <List {...props} />;
};

export default ProductList;
