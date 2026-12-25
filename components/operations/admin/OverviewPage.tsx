"use client";

import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import PageHeader from "../../platform/ui/PageHeader";
import { LoadFailed, LoadingRows } from "../../platform/ui/States";
import type { AdminOverview } from "../types";

const OverviewPage = () => {
  const t = useTranslations("operations.overview");
  const plans = useTranslations("operations.shops.plans");
  const { money, number, date } = useFormat();
  const { data, error, reload } = useLoad<AdminOverview>("admin/overview");

  if (error) return <LoadFailed error={error} onRetry={reload} />;
  if (!data) return <LoadingRows />;
  const created = data.setup[0]?.reached || 1;

  return (
    <>
      <PageHeader title={t("title")} />
      <dl className="mb-5 grid gap-3 sm:grid-cols-3">
        <Figure label={t("income")} value={money(data.monthly_income, data.currency)}>
          {Number(data.unpaid_income) > 0 && t("unpaid", { amount: money(data.unpaid_income, data.currency) })}
        </Figure>
        <Figure label={t("newShops")} value={number(data.new_shops)}>{t("before", { count: data.new_shops_before })}</Figure>
        <Figure label={t("allShops")} value={number(data.shops)} />
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={t("plans")}>
          <Bars
            rows={Object.entries(data.plans).map(([plan, count]) => ({
              label: plans(plan as keyof AdminOverview["plans"]),
              count,
              share: data.shops ? count / data.shops : 0,
            }))}
          />
        </Section>
        <Section title={t("setup")} note={t("setupNote")}>
          <Bars
            rows={data.setup.map((step) => ({
              label: t(`steps.${step.step}`),
              count: step.reached,
              share: step.reached / created,
              note: step.stopped_here ? t("stopped", { count: step.stopped_here }) : "",
            }))}
          />
        </Section>
        <Section title={t("trials")}>
          <ShopList empty={t("noTrials")} shops={data.trials_ending.map((shop) => ({ ...shop, note: date(shop.trial_ends_at) }))} />
        </Section>
        <Section title={t("failed")}>
          <ShopList empty={t("noFailed")} shops={data.failed_payments} />
        </Section>
      </div>
    </>
  );
};

const Figure = ({ label, value, children }: { label: string; value: string; children?: ReactNode }) => (
  <div className="panel px-4 py-3">
    <dt className="text-(--muted-ink)">{label}</dt>
    <dd className="display text-4xl">{value}</dd>
    <dd className="text-[0.9375rem] text-(--muted-ink)">{children}</dd>
  </div>
);

const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="panel px-4 py-4 sm:px-5">
    <h2 className="display text-2xl">{title}</h2>
    {note && <p className="mb-2 text-[0.9375rem] text-(--muted-ink)">{note}</p>}
    <div className="mt-2">{children}</div>
  </section>
);

/** One measure, so one color; every bar is named and numbered. */
const Bars = ({ rows }: { rows: { label: string; count: number; share: number; note?: string }[] }) => (
  <ul className="flex flex-col gap-3">
    {rows.map((row) => (
      <li key={row.label}>
        <p className="flex justify-between gap-3">
          <span>{row.label}</span>
          <span className="font-semibold tabular-nums">{row.count}</span>
        </p>
        <div aria-hidden className="h-2 rounded-r bg-(--tint)">
          <div className="h-2 rounded-r bg-(--aubergine)" style={{ width: `${row.share * 100}%` }} />
        </div>
        {row.note && <p className="text-[0.9375rem] text-(--muted-ink)">{row.note}</p>}
      </li>
    ))}
  </ul>
);

const ShopList = ({ shops, empty }: { shops: { id: number; name: string; note?: string }[]; empty: string }) =>
  shops.length ? (
    <ul className="divide-y divide-(--line)">
      {shops.map((shop) => (
        <li key={shop.id} className="flex justify-between gap-3 py-2">
          <Link href={`/admin/shops/${shop.id}`} className="link [overflow-wrap:anywhere]">{shop.name}</Link>
          <span className="flex-none text-(--muted-ink)">{shop.note}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-(--muted-ink)">{empty}</p>
  );

export default OverviewPage;
