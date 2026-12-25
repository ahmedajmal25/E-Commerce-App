import PaymentsPage from "@/components/platform/dashboard/PaymentsPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Payments" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  return <PaymentsPage justConnected={(await searchParams).connected === "1"} />;
}
