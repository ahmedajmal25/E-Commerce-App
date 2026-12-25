import { getTranslations } from "next-intl/server";
import CategoriesPage from "@/components/platform/products/CategoriesPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("products.categories") };
}

export default function Page() {
  return <CategoriesPage />;
}
