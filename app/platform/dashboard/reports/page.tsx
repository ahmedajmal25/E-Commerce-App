import ReportsPage from "@/components/platform/business/ReportsPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("reports.title") };
}

export default function Page() {
  return <ReportsPage />;
}
