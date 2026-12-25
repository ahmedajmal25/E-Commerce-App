import OrdersPage from "@/components/platform/orders/OrdersPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return <OrdersPage />;
}
