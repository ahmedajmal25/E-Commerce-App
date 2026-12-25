import OrderPage from "@/components/platform/orders/OrderPage";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ number: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Order ${(await params).number}` };
}

export default async function Page({ params }: Props) {
  return <OrderPage number={(await params).number} />;
}
