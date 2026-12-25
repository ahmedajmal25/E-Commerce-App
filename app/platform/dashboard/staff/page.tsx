import StaffPage from "@/components/platform/business/StaffPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("staff.title") };
}

export default function Page() {
  return <StaffPage />;
}
