"use client";

import type { ManagedProduct } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
import { request } from "@/lib/platform/request";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Minus, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useShop } from "../ShopContext";
import { LoadFailed } from "../ui/States";
import Thumb from "../ui/Thumb";
import type { Line } from "./ProductPicker";

interface Props {
  lines: Line[];
  onChange: (change: (lines: Line[]) => Line[]) => void;
}

const find = (query: string) => `manage/products?${new URLSearchParams({ query })}`;
const count = ({ value }: Line) => Math.max(Math.floor(Number(value)) || 0, 0);

/** What's being sold: tap a product, or find it by its name or number. */
const SaleProducts = ({ lines, onChange }: Props) => {
  const t = useTranslations("business.picker");
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [missing, setMissing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { data, error, reload } = useLoad<Page<ManagedProduct>>(find(query));

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const add = (product: ManagedProduct) =>
    onChange((lines) =>
      lines.some((line) => line.product.id === product.id)
        ? lines.map((line) => (line.product.id === product.id ? { ...line, value: String(Math.min(count(line) + 1, product.stock)) } : line))
        : [...lines, { product, value: "1" }]
    );

  // Barcode scanners type the number and then press Enter, faster than the search.
  const enter = async (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault(); // Never records the sale.
    const wanted = text.trim();
    if (!wanted) return;
    const found = await request<Page<ManagedProduct>>(find(wanted)).catch(() => null);
    if (!found) return;
    const sellable = found.results.filter(({ is_active, stock }) => is_active && stock > 0);
    const product = sellable.find(({ sku }) => sku.toLowerCase() === wanted.toLowerCase()) ?? (found.count === 1 ? sellable[0] : undefined);
    if (product) {
      add(product);
      // Unless the next one is already being typed.
      setText((now) => (now.trim() === wanted ? "" : now));
    } else if (!found.count) setMissing(true);
    input.current?.focus();
  };

  const offered = data?.results.filter(({ is_active }) => is_active).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, query ? 12 : 8);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-(--muted-ink)" />
        <input
          ref={input}
          type="search"
          autoComplete="off"
          aria-label={t("search")}
          placeholder={t("search")}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMissing(false);
          }}
          onKeyDown={enter}
          className="control pl-10"
        />
      </div>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : (
        <div role="status" className={cn(!(missing || offered?.length === 0) && "sr-only")}>
          {(missing || offered?.length === 0) && <p className="text-(--muted-ink)">{t("none")}</p>}
        </div>
      )}
      {!error && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4" aria-busy={!data}>
          {offered
            ? offered.map((product) => {
                const line = lines.find(({ product: { id } }) => id === product.id);
                return <Tile key={product.id} product={product} taken={line ? count(line) : 0} onPick={() => add(product)} />;
              })
            : Array.from({ length: 8 }, (_, i) => <li key={i} className="h-36 animate-pulse rounded-md bg-(--ground) motion-reduce:animate-none" />)}
        </ul>
      )}
    </div>
  );
};

const Tile = ({ product, taken, onPick }: { product: ManagedProduct; taken: number; onPick: () => void }) => {
  const t = useTranslations("business.picker");
  const { shop } = useShop();
  const { money } = useFormat();
  return (
    <li className="min-w-0">
      <button
        type="button"
        disabled={taken >= product.stock}
        onClick={onPick}
        className={cn(
          "relative flex size-full cursor-pointer flex-col rounded-md border-[1.5px] border-(--line) p-2 text-left leading-snug hover:border-(--ink) disabled:cursor-not-allowed disabled:hover:border-(--line)",
          taken > 0 && "border-(--ink)"
        )}
      >
        <Thumb src={product.picture} className={cn("mb-2 h-20 w-full", product.stock < 1 && "opacity-50")} />
        <span className="line-clamp-2 text-[0.9375rem] font-semibold wrap-anywhere">{fullName(product)}</span>
        <span className="mt-auto pt-1 text-[0.9375rem]">{money(product.price, shop.currency)}</span>
        <span className="text-sm text-(--muted-ink)">{t("stock", { stock: product.stock })}</span>
        {taken > 0 && (
          <span aria-hidden className="absolute top-1 right-1 grid h-7 min-w-7 place-items-center rounded-full bg-(--lemon) px-1.5 text-sm font-bold tabular-nums">
            {taken}
          </span>
        )}
      </button>
    </li>
  );
};

/** What the customer is buying, with how many of each. */
export const SaleLines = ({ lines, onChange }: Props) => {
  const t = useTranslations("business.picker");
  const { shop } = useShop();
  const { money } = useFormat();
  const change = (id: number, value: string) => onChange((lines) => lines.map((line) => (line.product.id === id ? { ...line, value } : line)));
  return (
    <ul className="divide-y divide-(--line)">
      {lines.map((line) => {
        const { product, value } = line;
        const name = fullName(product);
        const number = count(line);
        return (
          <li key={product.id} className="py-3 first:pt-0">
            <div className="flex items-start gap-3">
              <p className="min-w-0 flex-1 leading-snug font-semibold wrap-anywhere">{name}</p>
              <button
                type="button"
                className="btn btn-quiet -my-2 -mr-2 size-11 flex-none p-0!"
                aria-label={t("remove", { name })}
                onClick={() => onChange((lines) => lines.filter(({ product: { id } }) => id !== product.id))}
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <div className="flex">
                <button type="button" className="btn btn-secondary size-11 rounded-r-none! p-0!" aria-label={t("fewer", { name })} disabled={number <= 1} onClick={() => change(product.id, String(number - 1))}>
                  <Minus aria-hidden className="size-4" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={t("number", { name })}
                  className="control -mx-px w-14! rounded-none! px-1! text-center tabular-nums focus-visible:z-10"
                  value={value}
                  onFocus={(event) => event.target.select()}
                  onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                  onChange={(event) => change(product.id, event.target.value.replace(/\D/g, "").slice(0, 5))}
                />
                <button type="button" className="btn btn-secondary size-11 rounded-l-none! p-0!" aria-label={t("more", { name })} disabled={number >= product.stock} onClick={() => change(product.id, String(number + 1))}>
                  <Plus aria-hidden className="size-4" />
                </button>
              </div>
              <span className="tabular-nums">{money((Number(product.price) * number).toFixed(2), shop.currency)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export default SaleProducts;
