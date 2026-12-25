import OverviewPage from "@/components/platform/dashboard/OverviewPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <OverviewPage />;
}
