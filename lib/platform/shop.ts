import { ApiError } from "@/lib/client";
import type { ShopSettings } from "@/lib/manage-types";
import type { Platform } from "@/lib/types";
import { request } from "./request";

export const CURRENCIES = [
  { value: "USD", label: "US dollar ($)" },
  { value: "EUR", label: "Euro (€)" },
  { value: "GBP", label: "British pound (£)" },
];

export function currencySymbol(currency: string) {
  return { USD: "$", EUR: "€", GBP: "£" }[currency] ?? currency;
}

/** Could customers pay, once the shop is published and its plan is current? */
export function canTakeCards(shop: ShopSettings, platform: Platform) {
  return shop.stripe_ready || shop.plan === "complimentary" || platform.demo_payments;
}

export function hasWayToPay(shop: ShopSettings, platform: Platform) {
  return shop.accepts_pay_on_delivery || canTakeCards(shop, platform);
}

export function publishShop(published: boolean) {
  return request<ShopSettings>("manage/shop/publish", "POST", { published });
}

async function previewUrl() {
  return (await request<{ url: string }>("manage/shop/preview", "POST")).url;
}

/** Copies a link that shows the shop before it's published. */
export async function copyPreviewLink() {
  const url = previewUrl();
  // The promise goes in unawaited: Safari only allows copying straight after a click.
  const text = url.then((value) => new Blob([value], { type: "text/plain" }));
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
  } catch {
    await url; // If getting the link is what failed, say that instead.
    throw new ApiError("Your browser didn't allow copying. Open the preview and copy its address instead.", 0);
  }
}

/** Opens the shop the way customers will see it, published or not. */
export async function openPreview() {
  // Opened before waiting for the link, or browsers block it as a pop-up.
  const tab = window.open("", "_blank");
  try {
    const url = await previewUrl();
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/** A form body: JSON, unless a new picture has to go along. */
export function withImage(
  values: Record<string, string | number | boolean | null>,
  name: string,
  change: File | null | undefined
) {
  if (change === undefined) return values;
  if (change === null) return { ...values, [name]: null };
  const body = new FormData();
  for (const [key, value] of Object.entries(values)) body.set(key, value === null ? "" : String(value));
  body.set(name, change);
  return body;
}
