// Work on amounts and dates that doesn't depend on the language; useFormat.ts does the wording.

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

/** Whole days left until a moment; 0 once it has passed. */
export function daysUntil(value: string) {
  return Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000));
}

/** "Teapot (Large)": tells apart the options of one product. */
export function fullName({ name, option }: { name: string; option: string }) {
  return option ? `${name} (${option})` : name;
}
