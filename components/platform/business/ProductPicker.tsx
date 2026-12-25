"use client";

import type { ManagedProduct } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useShop } from "../ShopContext";
import SearchBox from "../ui/SearchBox";

export interface Line {
  product: ManagedProduct;
  value: string;
}

interface Props {
  lines: Line[];
  onChange: (lines: Line[]) => void;
  /** What a line starts with when it's added. */
  initial: string;
  showPrice?: boolean;
}

/** Search for products and give each one a number. */
const ProductPicker = ({ lines, onChange, initial, showPrice }: Props) => {
  const t = useTranslations("business.picker");
  const [query, setQuery] = useState("");
  const search = useCallback((value: string) => setQuery(value), []);
  return (
    <div className="flex flex-col gap-3">
      <SearchBox label={t("search")} value={query} onSearch={search} />
      {query && (
        <Matches
          query={query}
          showPrice={showPrice}
          taken={lines.map(({ product }) => product.id)}
          onPick={(product) => {
            onChange([...lines, { product, value: initial }]);
            setQuery("");
          }}
        />
      )}
      {lines.length > 0 && (
        <ul className="divide-y divide-(--line)">
          {lines.map(({ product, value }) => (
            <li key={product.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold [overflow-wrap:anywhere]">{fullName(product)}</p>
                <p className="text-[0.9375rem] text-(--muted-ink)">{t("stock", { stock: product.stock })}</p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                aria-label={t("number", { name: fullName(product) })}
                className="control w-20! text-right tabular-nums"
                value={value}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onChange(lines.map((line) => (line.product.id === product.id ? { ...line, value: e.target.value } : line)))}
              />
              <button
                type="button"
                className="btn btn-quiet size-11 p-0!"
                aria-label={t("remove", { name: fullName(product) })}
                onClick={() => onChange(lines.filter((line) => line.product.id !== product.id))}
              >
                <X aria-hidden className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Matches = ({ query, taken, showPrice, onPick }: { query: string; taken: number[]; showPrice?: boolean; onPick: (product: ManagedProduct) => void }) => {
  const t = useTranslations("business.picker");
  const { shop } = useShop();
  const { money } = useFormat();
  const { data } = useLoad<Page<ManagedProduct>>(`manage/products?${new URLSearchParams({ query })}`);
  if (!data) return null;
  const found = data.results.filter(({ id }) => !taken.includes(id)).slice(0, 8);
  if (!found.length) return <p className="text-(--muted-ink)">{t("none")}</p>;
  return (
    <ul className="divide-y divide-(--line) rounded-md border border-(--edge)">
      {found.map((product) => (
        <li key={product.id}>
          <button type="button" className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left hover:bg-(--tint)" onClick={() => onPick(product)}>
            <span className="min-w-0 [overflow-wrap:anywhere]">{fullName(product)}</span>
            <span className="flex-none text-(--muted-ink)">
              {showPrice ? money(product.price, shop.currency) : t("stock", { stock: product.stock })}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};

export default ProductPicker;
