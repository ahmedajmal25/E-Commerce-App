import { useLocale } from "next-intl";

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

/** Money, dates and countries in the current language. */
export function useFormat() {
  const locale = useLocale();
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  return {
    locale,
    /** Money stays a string: Intl formats decimal strings exactly. */
    money: (value: string, currency: string) =>
      new Intl.NumberFormat(locale, { style: "currency", currency }).format(value as Intl.StringNumericLiteral),
    /** The monthly price, without ".00" on round amounts. */
    planPrice: ({ plan_price, plan_currency }: { plan_price: string; plan_currency: string }) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: plan_currency,
        trailingZeroDisplay: "stripIfInteger",
      }).format(plan_price as Intl.StringNumericLiteral),
    number: (value: number) => value.toLocaleString(locale),
    date: (value: string) => new Date(value).toLocaleDateString(locale, DAY),
    dateTime: (value: string) =>
      new Date(value).toLocaleString(locale, { ...DAY, hour: "numeric", minute: "2-digit" }),
    /** For dates without a time ("2025-03-09"), which mustn't shift between time zones. */
    day: (value: string) =>
      new Date(value).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" }),
    /** Older orders hold a full name instead of an ISO code; show that as it is. */
    country: (code: string) => (/^[A-Z]{2}$/.test(code) ? (regions.of(code) ?? code) : code),
    currencyName: (code: string) => new Intl.DisplayNames([locale], { type: "currency" }).of(code) ?? code,
  };
}
