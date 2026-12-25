import { useLocale } from "next-intl";
import { useStore } from "./StoreProvider";

// Prices, numbers, countries and dates the way the visitor's language writes them.

/** Pass a currency for orders, which keep the one they were placed in. */
export function useMoney() {
  const locale = useLocale();
  const { shop } = useStore();
  return (amount: string, currency = shop.currency) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(Number(amount));
}

/** An average such as 4.5, always with one decimal. */
export function useRating() {
  const format = new Intl.NumberFormat(useLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (rating: number) => format.format(rating);
}

/** Older orders have a full name instead of a code, which stays as it is. */
export function useCountryName() {
  const names = new Intl.DisplayNames(useLocale(), { type: "region" });
  return (country: string) => (/^[A-Z]{2}$/.test(country) ? names.of(country) ?? country : country);
}

export function useDate() {
  const format = new Intl.DateTimeFormat(useLocale(), { dateStyle: "long" });
  return (date: string) => format.format(new Date(date));
}
