import { getTranslations } from "next-intl/server";
import ImportPage from "@/components/platform/products/ImportPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("import.title") };
}

export default function Page() {
  return <ImportPage />;
}
