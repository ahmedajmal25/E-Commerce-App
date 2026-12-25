import { getTranslations } from "next-intl/server";
import ProductsPage from "@/components/platform/products/ProductsPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("products.title") };
}

export default function Page() {
  return <ProductsPage />;
}
