import Landing from "@/components/platform/landing/Landing";
import { getPlatform } from "@/lib/api";
import { getOwnShop, getVisitor } from "@/lib/platform/server";
import { headers } from "next/headers";

export default async function LandingPage() {
  const [platform, visitor, shop, incoming] = await Promise.all([
    getPlatform(),
    getVisitor(),
    getOwnShop(),
    headers(),
  ]);
  return <Landing platform={platform} visitor={visitor} shop={shop} host={incoming.get("host") ?? ""} />;
}
