"use client";

import { useLocale } from "next-intl";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Country and currency names in the current language. */
export function useNames() {
  const locale = useLocale();
  // Node and the browser don't always name countries alike, so while the server's
  // page is being taken over, both show the code; the name follows at once.
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  const of = (type: "region" | "currency", code: string) =>
    inBrowser ? (new Intl.DisplayNames([locale], { type }).of(code) ?? code) : code;
  return {
    /** Older orders hold a full name instead of an ISO code; show that as it is. */
    country: (code: string) => (/^[A-Z]{2}$/.test(code) ? of("region", code) : code),
    currencyName: (code: string) => of("currency", code),
  };
}
