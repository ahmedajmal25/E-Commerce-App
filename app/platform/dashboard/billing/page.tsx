import BillingPage from "@/components/platform/dashboard/BillingPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Billing" };

export default function Page() {
  return <BillingPage />;
}
