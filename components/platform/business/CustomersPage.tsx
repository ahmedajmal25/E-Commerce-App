"use client";

import type { Customer } from "@/lib/business";
import { download } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import Pager from "../ui/Pager";
import SearchBox from "../ui/SearchBox";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";

const CustomersPage = () => {
  const t = useTranslations("business.customers");
  const { shop, may } = useShop();
  const { money, date } = useFormat();
  const { sayError } = useToaster();
  // The sort order travels in "status", the spare filter every list has.
  const { query, status: sort, page, setFilters } = useFilters();
  const params = new URLSearchParams({ query, sort, page: String(page) });
  const { data, error, loading, reload } = useLoad<Page<Customer>>(`manage/customers?${params}`);
  const search = useCallback((query: string) => setFilters({ query }), [setFilters]);
  const sorts = may("manager")
    ? (["last_order", "name", "orders", "spent"] as const)
    : (["last_order", "name", "orders"] as const);

  return (
    <>
      <PageHeader title={t("title")}>
        {may("manager") && (
          <Button variant="secondary" onClick={() => download("manage/customers/export").catch(sayError)}>{t("export")}</Button>
        )}
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label={t("search")} value={query} onSearch={search} />
        <select aria-label={t("sort")} className="control w-auto! max-sm:w-full!" value={sort || "last_order"} onChange={(e) => setFilters({ status: e.target.value })}>
          {sorts.map((value) => <option key={value} value={value}>{t(`sort_${value}`)}</option>)}
        </select>
      </div>
      {error ? (
        <LoadFailed error={error} onRetry={() => (page > 1 ? setFilters({ page: "" }) : reload())} />
      ) : (
        <div className={cn("panel transition-opacity", loading && data && "opacity-50")} aria-busy={loading}>
          {!data ? (
            <LoadingRows />
          ) : !data.count ? (
            query ? <Empty title={t("noMatch")} /> : <Empty title={t("none")}>{t("noneText")}</Empty>
          ) : (
            <>
              <table className="table">
                <caption className="sr-only">{t("title")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t("customer")}</th>
                    <th scope="col" className="num">{t("orders")}</th>
                    {may("manager") && <th scope="col" className="num">{t("spent")}</th>}
                    <th scope="col" className="max-md:hidden">{t("lastOrder")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((customer) => (
                    <tr key={customer.id} className="relative hover:bg-(--ground)">
                      <td>
                        <Link href={`/dashboard/customers/${customer.id}`} className="font-semibold [overflow-wrap:anywhere] after:absolute after:inset-0">
                          {customer.name || customer.email}
                        </Link>
                        <span className="block text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">{customer.email}</span>
                      </td>
                      <td className="num">{customer.orders}</td>
                      {customer.total_spent !== null && <td className="num">{money(customer.total_spent, shop.currency)}</td>}
                      <td className="whitespace-nowrap max-md:hidden">{date(customer.last_order)}</td>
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

export default CustomersPage;
