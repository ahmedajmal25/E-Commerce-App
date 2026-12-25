"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { formatDate, money } from "@/lib/platform/format";
import { download } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useCallback } from "react";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import Pager from "../ui/Pager";
import SearchBox from "../ui/SearchBox";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";
import { OrderBadge, paymentSummary } from "./status";

const STATUSES = [
  { value: "", label: "All orders" },
  { value: "to_ship", label: "To ship" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const OrdersPage = () => {
  const { query, status, page, setFilters } = useFilters();
  const { sayError } = useToaster();
  const params = new URLSearchParams({ query, status, page: String(page) });
  const { data, error, loading, reload } = useLoad<Page<ManagedOrder>>(`manage/orders?${params}`);
  const search = useCallback((query: string) => setFilters({ query }), [setFilters]);

  return (
    <>
      <PageHeader title="Orders">
        <Button variant="secondary" onClick={() => download("manage/export/orders").catch(sayError)}>
          Download as CSV
        </Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label="Search by number, name or email" value={query} onSearch={search} />
        <select
          aria-label="Status"
          className="control w-auto! max-sm:w-full!"
          value={status}
          onChange={(event) => setFilters({ status: event.target.value })}
        >
          {STATUSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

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
                title="No orders match"
                action={<Button variant="secondary" onClick={() => setFilters({ query: "", status: "" })}>Show all orders</Button>}
              >
                Try a different search, or another status.
              </Empty>
            ) : (
              <Empty title="No orders yet">
                When someone buys from you, the order shows up here and you get an email.
              </Empty>
            )
          ) : (
            <>
              <table className="table">
                <caption className="sr-only">Orders, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col" className="max-md:hidden">Date</th>
                    <th scope="col" className="max-md:hidden">Payment</th>
                    <th scope="col" className="max-sm:hidden">Status</th>
                    <th scope="col" className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((order) => (
                    <tr key={order.number} className="relative hover:bg-(--ground)">
                      <td>
                        {/* The link covers the whole row. */}
                        <Link href={`/dashboard/orders/${order.number}`} className="font-semibold [overflow-wrap:anywhere] after:absolute after:inset-0">
                          {order.full_name}
                        </Link>
                        <span className="block text-[0.9375rem] text-(--muted-ink) [overflow-wrap:anywhere]">{order.number}</span>
                        <span className="block text-[0.9375rem] text-(--muted-ink) md:hidden">{formatDate(order.created_at)}</span>
                        <span className="mt-1.5 block sm:hidden"><OrderBadge order={order} /></span>
                      </td>
                      <td className="whitespace-nowrap max-md:hidden">{formatDate(order.created_at)}</td>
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
