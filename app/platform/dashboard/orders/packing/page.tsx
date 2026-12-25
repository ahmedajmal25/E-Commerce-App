import PackingPage from "@/components/platform/business/PackingPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("packing.title") };
}

export default function Page() {
  return <PackingPage />;
}
