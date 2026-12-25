import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { getShop } from "@/lib/api";
import { isLanguage, LANGUAGE_COOKIE, preferredLanguage, type Language } from "@/lib/languages";

const SHOP_TEXTS = ["shop", "aftersales", "business"];
const PLATFORM_TEXTS = ["platform", "aftersales", "business", "operations"];

/** The visitor's own choice, else the shop's language, else the browser's. */
async function findLanguage(isShop: boolean): Promise<Language> {
  const chosen = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (isLanguage(chosen)) return chosen;
  if (isShop) {
    // No such shop, or no API: the page itself reports that.
    const shop = await getShop().catch(() => null);
    if (isLanguage(shop?.language)) return shop.language;
  }
  return preferredLanguage((await headers()).get("accept-language"));
}

export default getRequestConfig(async () => {
  const isShop = Boolean((await headers()).get("x-shop"));
  const locale = await findLanguage(isShop);
  // Shoppers never download the dashboard's texts, and the other way around.
  const namespaces = isShop ? SHOP_TEXTS : PLATFORM_TEXTS;
  const files = await Promise.all(
    namespaces.map((name) => import(`../messages/${locale}/${name}.json`))
  );
  const messages = Object.fromEntries(namespaces.map((name, i) => [name, files[i].default]));
  if (isShop) {
    const { account, confirmEmail } = messages.business;
    messages.business = { account, confirmEmail };
  }
  return { locale, messages, timeZone: "UTC" };
});
