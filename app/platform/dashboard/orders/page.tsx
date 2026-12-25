import { getTranslations } from "next-intl/server";
import OrdersPage from "@/components/platform/orders/OrdersPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("orders.title") };
}

export default function Page() {
  return <OrdersPage />;
}
