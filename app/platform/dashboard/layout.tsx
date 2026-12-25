import SignInFirst from "@/components/platform/account/SignInFirst";
import Shell from "@/components/platform/dashboard/Shell";
import { getPlatform } from "@/lib/api";
import { getOwnShop, getOwnShops, getVisitor } from "@/lib/platform/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const visitor = await getVisitor();
  if (!visitor) return <SignInFirst />;
  const [shop, platform, shops] = await Promise.all([getOwnShop(), getPlatform(), getOwnShops()]);
  if (!shop) redirect("/start");
  const role = shops?.find(({ current }) => current)?.role ?? "helper";
  return <Shell user={visitor} platform={platform} shop={shop} shops={shops ?? []} role={role}>{children}</Shell>;
}
