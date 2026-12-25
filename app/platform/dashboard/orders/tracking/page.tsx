import TrackingPage from "@/components/platform/business/TrackingPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("tracking.title") };
}

export default function Page() {
  return <TrackingPage />;
}
