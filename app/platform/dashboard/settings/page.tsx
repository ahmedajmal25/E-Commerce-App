import { getTranslations } from "next-intl/server";
import SettingsPage from "@/components/platform/settings/SettingsPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("nav.items.myShop") };
}

export default function Page() {
  return <SettingsPage />;
}
