// The one place where money and dates are turned into text.

/** Money stays a string: Intl formats decimal strings exactly. */
export function money(value: string, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    value as Intl.StringNumericLiteral
  );
}

/** Adds up money strings in whole cents, so nothing is lost to rounding. */
export function sumMoney(values: string[]) {
  const cents = values.reduce((sum, value) => sum + BigInt(value.replace(".", "")), BigInt(0));
  const digits = cents.toString().padStart(3, "0");
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

/** What people type for an amount ("12,50", " 12.5 ") as the API wants it. */
export function decimal(text: string) {
  return text.trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
}

const day: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", day);
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString("en-US", { ...day, hour: "numeric", minute: "2-digit" });
}

/** For dates without a time ("2025-03-09"), which mustn't shift between time zones. */
export function formatDay(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** Whole days left until a moment; 0 once it has passed. */
export function daysUntil(value: string) {
  return Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000));
}

/** "Teapot (Large)": tells apart the options of one product. */
export function fullName({ name, option }: { name: string; option: string }) {
  return option ? `${name} (${option})` : name;
}
