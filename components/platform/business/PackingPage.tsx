"use client";

import type { PackingList } from "@/lib/business";
import { useLoad } from "@/lib/platform/useLoad";
import { useNames } from "@/lib/platform/useNames";
import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";

const PackingPage = () => {
  const t = useTranslations("business.packing");
  const tn = useTranslations("business.orders");
  const { country } = useNames();
  const { data, error, reload } = useLoad<PackingList>("manage/orders/packing");
  return (
    <div className="max-w-3xl">
      <PageHeader title={t("title")} back={{ href: "/dashboard/orders", label: tn("title") }}>
        <Button variant="secondary" className="no-print" onClick={() => window.print()}>
          <Printer aria-hidden className="size-5" /> {t("print")}
        </Button>
      </PageHeader>
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <div className="panel"><LoadingRows /></div>
      ) : !data.orders.length ? (
        <div className="panel"><Empty title={t("none")} /></div>
      ) : (
        <>
          <section className="panel mb-5 p-5">
            <h2 className="display text-3xl">{t("fetch")}</h2>
            <ul className="mt-2 divide-y divide-(--line)">
              {data.products.map((product) => (
                <li key={`${product.name} ${product.sku}`} className="flex justify-between gap-4 py-2">
                  <span className="[overflow-wrap:anywhere]">{product.name}</span>
                  <span className="text-xl font-bold tabular-nums">{product.quantity}×</span>
                </li>
              ))}
            </ul>
          </section>
          <h2 className="display mb-3 text-3xl">{t("perOrder")}</h2>
          {data.orders.map((order) => (
            <section key={order.number} className="panel mb-3 break-inside-avoid p-5">
              <p className="font-bold [overflow-wrap:anywhere]">{order.full_name} · {order.number}</p>
              <p className="text-(--muted-ink) [overflow-wrap:anywhere]">
                {order.pickup ? t("pickup") : `${order.address}, ${order.postal_code} ${order.city}, ${country(order.country)}`}
              </p>
              <ul className="mt-2">
                {order.items.map((item, i) => <li key={i}><span className="font-semibold tabular-nums">{item.quantity}×</span> {item.name}</li>)}
              </ul>
              {order.note && <p className="mt-2 bg-(--lemon-soft) px-2 py-1">{order.note}</p>}
            </section>
          ))}
        </>
      )}
    </div>
  );
};

export default PackingPage;
