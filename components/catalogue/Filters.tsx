"use client";

import { useStore } from "@/components/store/StoreProvider";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { DEFAULT_SORT, listingHref, SORTS, type Listing, type Sort } from "./listing";

/** Every change goes straight into the address, back on page 1. */
const Filters = ({ listing, categories }: { listing: Listing; categories: Category[] }) => {
  const t = useTranslations("shop");
  const { theme } = useStore().shop;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(listing);

  const change = (changes: Partial<Listing>) => {
    const next = { ...shown, ...changes, page: 1 };
    startTransition(() => {
      setShown(next);
      router.push(listingHref(next), { scroll: false });
    });
  };

  return (
    <div
      className={cn(
        "grid grid-cols-2 items-center gap-3 sm:flex sm:flex-wrap",
        // The shelf has them in the coloured band with the title.
        theme !== "shelf" && "border-y border-line py-3"
      )}
      aria-busy={pending}
    >
      {pending && <span className="loading-bar" aria-hidden />}
      {categories.length > 1 && (
        <Select
          label={t("list.category")}
          // The catalogue lists them down the side, where there's room.
          className={theme === "catalogue" ? "lg:hidden" : ""}
          value={shown.category}
          onChange={(category) => change({ category })}
          options={[["", t("list.allCategories")], ...categories.map(({ slug, name }): [string, string] => [slug, name])]}
        />
      )}
      <Toggle label={t("list.inStock")} checked={shown.in_stock} onChange={(in_stock) => change({ in_stock })} />
      <Toggle label={t("list.onSale")} checked={shown.on_sale} onChange={(on_sale) => change({ on_sale })} />
      <Select
        label={t("list.sortBy")}
        className={cn("sm:ml-auto", categories.length < 2 && "max-sm:col-span-2")}
        value={shown.sort || DEFAULT_SORT[theme]}
        onChange={(sort) => change({ sort: sort as Sort })}
        options={SORTS.map((sort) => [sort, t(`sort.${sort}`)])}
      />
    </div>
  );
};

interface SelectProps {
  label: string;
  value: string;
  options: [value: string, name: string][];
  className?: string;
  onChange: (value: string) => void;
}

const Select = ({ label, value, options, className, onChange }: SelectProps) => (
  <label className={cn("flex min-w-0 items-center gap-2", className)}>
    <span className="shrink-0 text-ink-soft max-sm:sr-only">{label}</span>
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="dropdown h-11 w-full min-w-0 rounded-shop border border-edge bg-white pl-3 text-base sm:w-56"
    >
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  </label>
);

const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) => (
  <label className="flex min-h-11 items-center justify-center gap-2 rounded-shop border border-edge bg-white px-4 text-center leading-tight font-medium hover:border-ink has-checked:border-brand-edge has-checked:bg-brand has-checked:text-on-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink max-sm:order-last">
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="sr-only"
    />
    {checked && <Check className="size-4 shrink-0" aria-hidden />}
    {label}
  </label>
);

export default Filters;
