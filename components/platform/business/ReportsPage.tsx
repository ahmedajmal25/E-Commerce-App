"use client";

import type { MoneyRow, Report } from "@/lib/business";
import { download } from "@/lib/platform/request";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { TextField } from "../ui/Field";
import PageHeader from "../ui/PageHeader";
import Button from "../ui/Button";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const PERIODS = ["days30", "month", "lastMonth", "year", "custom"] as const;
type Period = (typeof PERIODS)[number];

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** [from, to] as dates. Empty lets the API choose. */
function range(period: Period, custom: [string, string]): [string, string] {
  const now = new Date();
  const [year, month] = [now.getFullYear(), now.getMonth()];
  if (period === "month") return [iso(new Date(year, month, 1)), iso(now)];
  if (period === "lastMonth") return [iso(new Date(year, month - 1, 1)), iso(new Date(year, month, 0))];
  if (period === "year") return [iso(new Date(year, 0, 1)), iso(now)];
  return period === "custom" ? custom : ["", ""];
}

const ReportsPage = () => {
  const t = useTranslations("business.reports");
  const [period, setPeriod] = useState<Period>("days30");
  const [custom, setCustom] = useState<[string, string]>(["", ""]);
  const [from, to] = range(period, custom);
  const query = new URLSearchParams({ from, to }).toString();
  const { data, error, loading, reload } = useLoad<Report>(`manage/reports?${query}`);

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <select aria-label={t("period")} className="control w-auto!" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
          {PERIODS.map((value) => <option key={value} value={value}>{t(value)}</option>)}
        </select>
        {period === "custom" && (
          <>
            <TextField type="date" label={t("from")} value={custom[0]} onChange={(value) => setCustom([value, custom[1]])} />
            <TextField type="date" label={t("to")} value={custom[1]} onChange={(value) => setCustom([custom[0], value])} />
          </>
        )}
      </div>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <div className="panel"><LoadingRows /></div>
      ) : (
        <div className={cn("flex flex-col gap-5 transition-opacity", loading && "opacity-50")} aria-busy={loading}>
          <Results report={data} query={query} />
        </div>
      )}
    </>
  );
};

const Results = ({ report, query }: { report: Report; query: string }) => {
  const t = useTranslations("business.reports");
  const { money, day } = useFormat();
  const { sayError } = useToaster();
  const amount = (value: string) => money(value, report.currency);
  const csv = (section: string) => download(`manage/reports/${section}/csv?${query}`).catch(sayError);
  const moneyHead = [t("orderCount"), t("sales"), t("refunds"), t("revenue"), t("vatTotal")];
  const moneyCells = (row: MoneyRow) => [row.orders, amount(row.sales), amount(row.refunds), amount(row.revenue), amount(row.tax)];
  const goodsHead = [t("name"), t("quantity"), t("amount")];
  const goodsRows = (rows: Report["products"]) => rows.map((row) => [row.name || t("noCategory"), row.quantity, amount(row.amount)]);
  const busyDays = report.days.filter((row) => row.orders || Number(row.refunds));

  return (
    <>
      <section className="panel p-5">
        <p className="text-(--muted-ink)">{t("revenue")}</p>
        <p className="display text-6xl">{amount(report.current.revenue)}</p>
        <p className="text-(--muted-ink)">{t("before", { amount: amount(report.previous.revenue) })}</p>
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
          {[
            [t("orderCount"), report.current.orders],
            [t("sales"), amount(report.current.sales)],
            [t("refunds"), amount(report.current.refunds)],
            [t("vatTotal"), amount(report.current.tax)],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-(--muted-ink)">{label}</dt><dd className="text-2xl font-bold">{value}</dd></div>
          ))}
        </dl>
        {report.unpaid.orders > 0 && <p className="mt-3">{t("unpaid", { count: report.unpaid.orders, amount: amount(report.unpaid.total) })}</p>}
        <p className="mt-3 text-[0.9375rem] text-(--muted-ink)">{t("how")}</p>
        <Button variant="quiet" className="-ml-2 mt-1" onClick={() => csv("entries")}>{t("csvOf", { name: t("entries") })}</Button>
      </section>
      <Section title={t("vat")} onCsv={() => csv("vat")} head={[t("rate"), t("net"), t("vatTotal"), t("gross")]} rows={report.vat.map((row) => [`${Number(row.rate)} %`, amount(row.net), amount(row.tax), amount(row.gross)])} />
      <Section title={t("payments")} onCsv={() => csv("payments")} head={[t("name"), ...moneyHead]} rows={report.payments.map((row) => [row.name, ...moneyCells(row)])} />
      <Section title={t("countries")} onCsv={() => csv("countries")} head={[t("name"), ...moneyHead]} rows={report.countries.map((row) => [row.name, ...moneyCells(row)])} />
      <Section title={t("categories")} onCsv={() => csv("categories")} head={goodsHead} rows={goodsRows(report.categories)} />
      <Section title={t("products")} onCsv={() => csv("products")} head={goodsHead} rows={goodsRows(report.products)} />
      <Section title={t("days")} onCsv={() => csv("days")} head={[t("day"), ...moneyHead]} rows={busyDays.map((row) => [day(row.date), ...moneyCells(row)])} />
    </>
  );
};

/** The first column is text, the rest are numbers. */
const Section = ({ title, head, rows, onCsv }: { title: string; head: string[]; rows: ReactNode[][]; onCsv: () => void }) => {
  const t = useTranslations("business.reports");
  return (
    <section className="panel min-w-0 px-2 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3">
        <h2 className="display text-3xl">{title}</h2>
        <Button variant="quiet" aria-label={t("csvOf", { name: title })} onClick={onCsv}>{t("csv")}</Button>
      </div>
      {!rows.length ? (
        <p className="px-3 text-(--muted-ink)">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table mt-2">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>{head.map((label, i) => <th key={label} scope="col" className={i ? "num" : undefined}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((cells, i) => (
                <tr key={i}>{cells.map((cell, j) => <td key={j} className={j ? "num whitespace-nowrap" : "[overflow-wrap:anywhere]"}>{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default ReportsPage;
