import SignInFirst from "@/components/platform/account/SignInFirst";
import Shell from "@/components/platform/dashboard/Shell";
import { getPlatform } from "@/lib/api";
import { getOwnShop, getVisitor } from "@/lib/platform/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const visitor = await getVisitor();
  if (!visitor) return <SignInFirst />;
  const [shop, platform] = await Promise.all([getOwnShop(), getPlatform()]);
  if (!shop) redirect("/start");
  return <Shell user={visitor} platform={platform} shop={shop}>{children}</Shell>;
}
