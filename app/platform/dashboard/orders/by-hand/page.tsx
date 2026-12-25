import SalePage from "@/components/platform/business/SalePage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("sale.title") };
}

export default function Page() {
  return <SalePage />;
}
