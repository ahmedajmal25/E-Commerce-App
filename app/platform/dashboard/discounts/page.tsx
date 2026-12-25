import { getTranslations } from "next-intl/server";
import DiscountsPage from "@/components/platform/dashboard/DiscountsPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("discounts.title") };
}

export default function Page() {
  return <DiscountsPage />;
}
