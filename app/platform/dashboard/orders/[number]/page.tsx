import { getTranslations } from "next-intl/server";
import OrderPage from "@/components/platform/orders/OrderPage";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ number: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations("platform.orders");
  return { title: `${t("order")} ${(await params).number}` };
}

export default async function Page({ params }: Props) {
  return <OrderPage number={(await params).number} />;
}
