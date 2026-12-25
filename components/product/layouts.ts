import type { ProductDetail, Shop, Theme } from "@/lib/types";
import CatalogueProduct from "./CatalogueProduct";
import ShelfProduct from "./ShelfProduct";
import ShowcaseProduct from "./ShowcaseProduct";

export interface ProductLayoutProps {
  product: ProductDetail;
  shop: Shop;
  /** The way back to the category, when there's more than one. */
  breadcrumb: React.ReactNode;
}

export const PRODUCT_LAYOUTS: Record<Theme, React.ComponentType<ProductLayoutProps>> = {
  catalogue: CatalogueProduct,
  shelf: ShelfProduct,
  showcase: ShowcaseProduct,
};
