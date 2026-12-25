import CustomersPage from "@/components/platform/business/CustomersPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("customers.title") };
}

export default function Page() {
  return <CustomersPage />;
}
