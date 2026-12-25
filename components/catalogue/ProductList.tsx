"use client";

// In the browser, because React 19.1 can trip while hydrating a long list that
// arrives in pieces, and then draws the whole page again. Next.js 16 fixes that.

import { useStore } from "@/components/store/StoreProvider";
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
const ProductList = (props: ListProps) => {
  const List = LISTS[useStore().shop.theme];
  return <List {...props} />;
};

export default ProductList;
