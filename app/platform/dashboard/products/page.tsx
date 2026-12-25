import ProductsPage from "@/components/platform/products/ProductsPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Products" };

export default function Page() {
  return <ProductsPage />;
}
