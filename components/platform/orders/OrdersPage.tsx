"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import { download } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useCallback, useState } from "react";
import ShipSelected from "../business/ShipSelected";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import Pager from "../ui/Pager";
import SearchBox from "../ui/SearchBox";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";
import { OrderBadge, usePaymentSummary } from "./status";

const STATUSES = ["", "to_ship", "shipped", "delivered", "cancelled"] as const;

const OrdersPage = () => {
  const t = useTranslations("platform.orders");
  const { money, date } = useFormat();
  const paymentSummary = usePaymentSummary();
  const { query, status, page, setFilters } = useFilters();
  const { sayError } = useToaster();
  const { may } = useShop();
  const params = new URLSearchParams({ query, status, page: String(page) });
  const { data, error, loading, reload } = useLoad<Page<ManagedOrder>>(`manage/orders?${params}`);
  // Orders ticked to be marked as shipped together.
  const [selected, setSelected] = useState<string[]>([]);
  const tb = useTranslations("business.orders");
  const picking = status === "to_ship";
  const shown = new Set(data?.results.map((order) => order.number));
  const ticked = picking ? selected.filter((number) => shown.has(number)) : [];
  const search = useCallback((query: string) => setFilters({ query }), [setFilters]);

  return (
    <>
      <PageHeader title={t("title")}>
        <Link href="/dashboard/orders/by-hand" className="btn btn-primary">{tb("newSale")}</Link>
        <Link href="/dashboard/orders/packing" className="btn btn-secondary">{tb("packing")}</Link>
        <Link href="/dashboard/orders/tracking" className="btn btn-secondary">{tb("upload")}</Link>
        <Button variant="secondary" onClick={() => download("manage/export/orders?status=to_ship").catch(sayError)}>
          {t("labels")}
        </Button>
        {may("manager") && (
          <Button variant="secondary" onClick={() => download("manage/export/orders").catch(sayError)}>
            {t("csv")}
          </Button>
        )}
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label={t("search")} value={query} onSearch={search} />
        <select
          aria-label={t("status")}
          className="control w-auto! max-sm:w-full!"
          value={status}
          onChange={(event) => setFilters({ status: event.target.value })}
        >
          {STATUSES.map((value) => <option key={value} value={value}>{t(`filter.${value || "all"}`)}</option>)}
        </select>
      </div>

      <ShipSelected
        numbers={ticked}
        onDone={async () => {
          setSelected([]);
          await reload();
        }}
      />

      {error ? (
        // Also reached with a page number past the end, after orders moved on.
        <LoadFailed error={error} onRetry={() => (page > 1 ? setFilters({ page: "" }) : reload())} />
      ) : (
        <div className={cn("panel transition-opacity", loading && data && "opacity-50")} aria-busy={loading}>
          {!data ? (
            <LoadingRows />
          ) : !data.count ? (
            query || status ? (
              <Empty
                title={t("noMatch")}
                action={<Button variant="secondary" onClick={() => setFilters({ query: "", status: "" })}>{t("showAll")}</Button>}
              >
                {t("noMatchText")}
              </Empty>
            ) : (
              <Empty title={t("none")}>
                {t("noneText")}
              </Empty>
            )
          ) : (
            <>
              <table className="table">
                <caption className="sr-only">{t("caption")}</caption>
                <thead>
                  <tr>
                    {picking && <td />}
                    <th scope="col">{t("order")}</th>
                    <th scope="col" className="max-md:hidden">{t("date")}</th>
                    <th scope="col" className="max-md:hidden">{t("payment")}</th>
                    <th scope="col" className="max-sm:hidden">{t("status")}</th>
                    <th scope="col" className="num">{t("total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((order) => (
                    <tr key={order.number} className="relative hover:bg-(--ground)">
                      {picking && (
                        <td className="w-0">
                          {/* Above the link that covers the row. */}
                          <input
                            type="checkbox"
                            className="relative z-10"
                            aria-label={tb("select", { number: order.number })}
                            checked={ticked.includes(order.number)}
                            onChange={(e) => setSelected(e.target.checked ? [...ticked, order.number] : ticked.filter((n) => n !== order.number))}
                          />
                        </td>
                      )}
                      <td>
                        {/* The link covers the whole row. */}
                        <Link href={`/dashboard/orders/${order.number}`} className="font-semibold [overflow-wrap:anywhere] after:absolute after:inset-0">
                          {order.full_name || tb("walkIn")}
                        </Link>
                        <span className="block text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">{order.number}</span>
                        <span className="block text-[0.9375rem] text-(--muted-ink) md:hidden">{date(order.created_at)}</span>
                        <span className="mt-1.5 block sm:hidden"><OrderBadge order={order} /></span>
                      </td>
                      <td className="whitespace-nowrap max-md:hidden">{date(order.created_at)}</td>
                      <td className="max-md:hidden">{paymentSummary(order)}</td>
                      <td className="max-sm:hidden"><OrderBadge order={order} /></td>
                      <td className="num">{money(order.total, order.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager page={page} count={data.count} onPage={(next) => setFilters({ page: String(next) })} />
            </>
          )}
        </div>
      )}
    </>
  );
};

export default OrdersPage;
