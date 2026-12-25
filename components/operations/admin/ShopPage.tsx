"use client";

import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import Notice from "../../platform/ui/Notice";
import PageHeader from "../../platform/ui/PageHeader";
import { LoadFailed, LoadingRows } from "../../platform/ui/States";
import QuestionStatus from "../QuestionStatus";
import type { AdminShop } from "../types";
import LogList from "./LogList";
import PlanBadges from "./PlanBadges";
import ShopActions from "./ShopActions";

const ShopPage = ({ id }: { id: string }) => {
  const t = useTranslations("operations.shop");
  const orderStatus = useTranslations("operations.orderStatus");
  const { money, date, number } = useFormat();
  const { data: shop, setData, error, reload } = useLoad<AdminShop>(`admin/shops/${id}`);

  if (error) return <LoadFailed error={error} onRetry={reload} />;
  if (!shop) return <LoadingRows />;
  const figures = shop.figures;
  const rows: [string, ReactNode][] = [
    [t("address"), <a key="url" href={shop.url} target="_blank" rel="noreferrer" className="link">{shop.url}</a>],
    [t("owner"), shop.owner_email || "–"],
    [t("contact"), shop.contact_email || "–"],
    [t("created"), date(shop.created_at)],
    ...(shop.plan === "trialing" ? [[t("trialEnds"), date(shop.trial_ends_at)] as [string, ReactNode]] : []),
    [t("products"), t("productCount", { all: figures.products, hidden: figures.hidden_products, soldOut: figures.sold_out_products })],
    [t("orders"), number(figures.orders)],
    [t("recent"), t("recentValue", { count: figures.recent_orders, amount: money(figures.recent_revenue, figures.currency) })],
  ];

  return (
    <>
      <PageHeader title={shop.name} back={{ href: "/admin/shops", label: t("back") }} />
      <div className="mb-4"><PlanBadges shop={shop} /></div>
      {shop.suspension && (
        <Notice tone="error" className="mb-4" title={`${t("suspendedOn", { date: date(shop.suspension.created_at) })} ${shop.suspension.ground_label}`}>
          <p className="whitespace-pre-line">{shop.suspension.reason}</p>
        </Notice>
      )}
      {shop.open_reports > 0 && (
        <Notice tone="warning" className="mb-4" action={<Link href="/admin/reports" className="btn btn-secondary">{t("seeReports")}</Link>}>
          {t("openReports", { count: shop.open_reports })}
        </Notice>
      )}
      <ShopActions shop={shop} onChange={setData} />

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Section title={t("facts")}>
          <dl className="px-4 pb-3">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-wrap gap-x-4 border-t border-(--line) py-2 first:border-0">
                <dt className="w-36 flex-none text-(--muted-ink)">{label}</dt>
                <dd className="min-w-0 flex-1 [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section title={t("problems")}>
          {shop.problems.length ? (
            <ul className="list-disc px-4 pb-4 pl-9">
              {shop.problems.map((problem) => <li key={problem}>{t(`problemList.${problem}`)}</li>)}
            </ul>
          ) : (
            <p className="px-4 pb-4 text-(--muted-ink)">{t("noProblems")}</p>
          )}
        </Section>
        <Section title={t("latest")}>
          {shop.latest_orders.length ? (
            <ul className="divide-y divide-(--line)">
              {shop.latest_orders.map((order) => (
                <li key={order.number} className="flex flex-wrap justify-between gap-x-4 px-4 py-2">
                  <span>{order.number}</span>
                  <span className="text-(--muted-ink)">{date(order.created_at)}, {orderStatus(order.status)}</span>
                  <span className="font-semibold tabular-nums">{money(order.total, order.currency)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 pb-4 text-(--muted-ink)">{t("noOrders")}</p>
          )}
        </Section>
        <Section title={t("questions")}>
          {shop.questions.length ? (
            <ul className="divide-y divide-(--line)">
              {shop.questions.map((question) => (
                <li key={question.id} className="flex items-start justify-between gap-3 px-4 py-2">
                  <Link href={`/admin/help/${question.id}`} className="link [overflow-wrap:anywhere]">{question.subject}</Link>
                  <QuestionStatus status={question.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 pb-4 text-(--muted-ink)">{t("noQuestions")}</p>
          )}
        </Section>
      </div>

      {shop.log.length > 0 && (
        <div className="mt-5">
          <Section title={t("history")}>
            <LogList entries={shop.log} />
          </Section>
        </div>
      )}
    </>
  );
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="panel">
    <h2 className="display px-4 pb-2 pt-3 text-2xl">{title}</h2>
    {children}
  </section>
);

export default ShopPage;
