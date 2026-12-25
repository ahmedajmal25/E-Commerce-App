import { getTranslations } from "next-intl/server";
import PaymentsPage from "@/components/platform/dashboard/PaymentsPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("payments.title") };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  return <PaymentsPage justConnected={(await searchParams).connected === "1"} />;
}
