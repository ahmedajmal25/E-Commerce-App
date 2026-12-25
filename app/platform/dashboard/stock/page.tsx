import StockPage from "@/components/platform/business/StockPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("stock.title") };
}

export default function Page() {
  return <StockPage />;
}
