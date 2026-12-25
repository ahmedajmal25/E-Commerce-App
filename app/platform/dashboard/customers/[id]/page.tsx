import CustomerPage from "@/components/platform/business/CustomerPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("business");
  return { title: t("customers.customer") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CustomerPage id={encodeURIComponent((await params).id)} />;
}
