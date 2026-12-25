import { getTranslations } from "next-intl/server";
import OverviewPage from "@/components/platform/dashboard/OverviewPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("overview.title") };
}

export default function Page() {
  return <OverviewPage />;
}
