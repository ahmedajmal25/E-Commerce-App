// Who is visiting, for server components. lib/api.ts only reads public data.
import { cookies, headers } from "next/headers";
import { cache } from "react";
import type { Overview, ShopSettings } from "../manage-types";
import type { ManagedShopRef } from "../business";
import type { User } from "../types";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

async function getOwn<T>(path: string): Promise<T | null> {
  const session = (await cookies()).get("sessionid")?.value;
  if (!session) return null;
  const incoming = await headers(); // For names the API writes out, such as roles.
  const response = await fetch(`${API_URL}/api/${path}`, {
    cache: "no-store",
    headers: {
      Cookie: `sessionid=${session}`,
      "X-Language": incoming.get("x-language") ?? "",
      "Accept-Language": incoming.get("accept-language") ?? "",
    },
  });
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new Error(`The API answered ${response.status} for ${path}`);
  return response.json();
}

export const getVisitor = cache(async () => {
  const answer = await getOwn<{ user: User | null }>("auth/me");
  return answer?.user ?? null;
});

export const getOwnShop = cache(() => getOwn<ShopSettings>("manage/shop"));
export const getAdminStatus = cache(() => getOwn<{ platform: string }>("admin/status"));
export const getOwnShops = cache(() => getOwn<ManagedShopRef[]>("manage/shops"));
export const getOwnOverview = cache(() => getOwn<Overview>("manage/overview"));
