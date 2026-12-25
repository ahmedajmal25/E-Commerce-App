import { getTranslations } from "next-intl/server";
import BillingPage from "@/components/platform/dashboard/BillingPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("billing.title") };
}

export default function Page() {
  return <BillingPage />;
}
