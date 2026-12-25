"use client";

import { newId, type StockChange } from "@/lib/business";
import { request } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useForm } from "@/lib/platform/useForm";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import { CheckField, SelectField, TextField } from "../ui/Field";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import Pager from "../ui/Pager";
import SearchBox from "../ui/SearchBox";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";
import ProductPicker, { type Line } from "./ProductPicker";

const ENTRY_REASONS = ["delivery", "correction", "count"] as const;
const FILTERS = ["sale", "cancelled", "return", "delivery", "correction", "count", "list", "new"] as const;
type EntryReason = (typeof ENTRY_REASONS)[number];

const StockPage = () => {
  const t = useTranslations("business.stock");
  const { may } = useShop();
  const { query, status: reason, page, setFilters } = useFilters();
  const params = new URLSearchParams({ query, reason, page: String(page) });
  const history = useLoad<Page<StockChange>>(`manage/stock/history?${params}`);
  const { dateTime } = useFormat();
  const search = useCallback((query: string) => setFilters({ query }), [setFilters]);
  const { data, error, loading, reload } = history;

  return (
    <>
      <PageHeader title={t("title")} />
      <Entry onSaved={reload} />
      <h2 className="display mb-3 mt-8 text-3xl">{t("history")}</h2>
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label={t("search")} value={query} onSearch={search} />
        <select aria-label={t("why")} className="control w-auto! max-sm:w-full!" value={reason} onChange={(e) => setFilters({ status: e.target.value })}>
          <option value="">{t("all")}</option>
          {FILTERS.map((value) => <option key={value} value={value}>{t(`filter_${value}`)}</option>)}
        </select>
      </div>
      {error ? (
        <LoadFailed error={error} onRetry={() => (page > 1 ? setFilters({ page: "" }) : reload())} />
      ) : (
        <div className={cn("panel transition-opacity", loading && data && "opacity-50")} aria-busy={loading}>
          {!data ? (
            <LoadingRows />
          ) : !data.count ? (
            <Empty title={t("empty")} />
          ) : (
            <>
              <table className="table">
                <caption className="sr-only">{t("history")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t("product")}</th>
                    <th scope="col" className="num">{t("change")}</th>
                    <th scope="col" className="num max-sm:hidden">{t("left")}</th>
                    <th scope="col">{t("why")}</th>
                    <th scope="col" className="max-md:hidden">{t("date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((change) => (
                    <tr key={change.id}>
                      <td className="wrap-anywhere">{change.product_name}</td>
                      <td className="num font-semibold">{change.change > 0 ? `+${change.change}` : change.change}</td>
                      <td className="num max-sm:hidden">{change.stock_after}</td>
                      <td>
                        {change.reason_label}
                        <span className="block text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">
                          {change.order && <Link href={`/dashboard/orders/${change.order}`} className="link min-[23rem]:whitespace-nowrap">{change.order}</Link>} {change.by} {change.note}
                        </span>
                      </td>
                      <td className="max-md:hidden">{dateTime(change.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager page={page} count={data.count} onPage={(next) => setFilters({ page: String(next) })} />
            </>
          )}
        </div>
      )}
      {may("manager") && <LowStock />}
    </>
  );
};

const Entry = ({ onSaved }: { onSaved: () => Promise<void> }) => {
  const t = useTranslations("business.stock");
  const { say } = useToaster();
  const [lines, setLines] = useState<Line[]>([]);
  const form = useForm({ reason: "delivery", note: "" });
  // The same id until it succeeds, so a repeated press can't count twice.
  const id = useRef(newId());
  const reason = form.values.reason as EntryReason;

  const save = form.submit(async () => {
    const counting = reason === "count";
    await request("manage/stock", "POST", {
      request_id: id.current,
      reason,
      note: form.values.note,
      items: lines.map(({ product, value }) => ({ product: product.id, [counting ? "stock" : "change"]: Number(value) })),
    });
    id.current = newId();
    setLines([]);
    form.reset({ reason, note: "" });
    say(t("saved"));
    await onSaved();
  });

  return (
    <form method="post" onSubmit={save} noValidate className="panel flex flex-col gap-4 p-5">
      <h2 className="display text-3xl">{t("record")}</h2>
      <SelectField label={t("reason")} value={reason} onChange={(next) => form.set({ reason: next })} hint={t(`hint_${reason}`)}>
        {ENTRY_REASONS.map((value) => <option key={value} value={value}>{t(`reason_${value}`)}</option>)}
      </SelectField>
      <ProductPicker lines={lines} onChange={setLines} initial="" />
      {lines.length > 0 && (
        <>
          <TextField label={t("note")} optional maxLength={200} value={form.values.note} onChange={(note) => form.set({ note })} />
          {(form.error || form.fields.items) && <Notice tone="error">{form.fields.items ?? form.error}</Notice>}
          <div><Button type="submit" busy={form.busy}>{t("save")}</Button></div>
        </>
      )}
    </form>
  );
};

interface Settings {
  low_stock_level: number;
  low_stock_email: boolean;
}

const LowStock = () => {
  const { data } = useLoad<Settings>("manage/stock/settings");
  return data ? <LowStockForm settings={data} /> : null;
};

const LowStockForm = ({ settings }: { settings: Settings }) => {
  const t = useTranslations("business.stock");
  const { say } = useToaster();
  const form = useForm({ level: String(settings.low_stock_level), email: settings.low_stock_email });
  const save = form.submit(async () => {
    await request("manage/stock/settings", "PATCH", { low_stock_level: form.values.level, low_stock_email: form.values.email });
    say(t("settingsSaved"));
  });
  return (
    <form method="post" onSubmit={save} noValidate className="panel mt-5 flex max-w-xl flex-col gap-4 p-5">
      <h2 className="display text-3xl">{t("low")}</h2>
      <TextField label={t("level")} inputMode="numeric" value={form.values.level} onChange={(level) => form.set({ level })} error={form.fields.low_stock_level} />
      <CheckField label={t("email")} checked={form.values.email} onChange={(email) => form.set({ email })} />
      {form.error && <Notice tone="error">{form.error}</Notice>}
      <div><Button type="submit" variant="secondary" busy={form.busy}>{t("save")}</Button></div>
    </form>
  );
};

export default StockPage;
