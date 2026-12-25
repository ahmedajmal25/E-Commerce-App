import Withdraw from "@/components/order/Withdraw";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("aftersales.legal"))("withdraw"), robots: { index: false } };
}

export default function Page() {
  return <Withdraw />;
}
