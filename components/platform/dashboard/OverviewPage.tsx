"use client";

import type { Overview } from "@/lib/manage-types";
import { fullName, money, plural } from "@/lib/platform/format";
import { useLoad } from "@/lib/platform/useLoad";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Badge from "../ui/Badge";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import { PaymentNotice, PlanNotice } from "./Notices";
import SalesChart from "./SalesChart";
import SetupChecklist from "./SetupChecklist";
import ShopStatus from "./ShopStatus";

const RANGES = [7, 30, 90];

const OverviewPage = () => {
  const { shop } = useShop();
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useLoad<Overview>(`manage/overview?days=${days}`);

  return (
    <>
      <PageHeader title="Overview" />
      <PlanNotice />
      {error && <LoadFailed error={error} onRetry={reload} />}
      {!data ? (
        !error && <div className="panel"><LoadingRows /></div>
      ) : (
        <div className="flex flex-col gap-5">
          <PaymentNotice />
          <ShopStatus hasProducts={data.setup.products} onChange={reload} />
          <SetupChecklist setup={data.setup} />

          <div className="grid items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-5">
              <Link href="/dashboard/orders?status=to_ship" className={cn("price-card flex flex-col gap-1 px-5 pb-6 pt-6 hover:underline", !data.to_ship && "bg-white!")}>
                <span className="display text-8xl">{data.to_ship}</span>
                <span className="text-xl font-bold leading-tight">
                  {data.to_ship === 1 ? "order to ship" : "orders to ship"}
                </span>
              </Link>

              <section className="panel min-w-0 px-5 py-5">
                <h2 className="display text-3xl">Running low</h2>
                {data.low_stock.length ? (
                  <>
                    <ul className="mt-2 divide-y divide-(--line)">
                      {data.low_stock.map(({ id, name, option, stock }) => (
                        <li key={id} className="flex items-center justify-between gap-4 py-2.5">
                          <Link href={`/dashboard/products/${id}`} className="link min-w-0 [overflow-wrap:anywhere]">
                            {fullName({ name, option })}
                          </Link>
                          <Badge tone={stock ? "todo" : "bad"}>{stock ? `${stock} left` : "Sold out"}</Badge>
                        </li>
                      ))}
                    </ul>
                    <Link href="/dashboard/products?status=low" className="link mt-3 inline-block py-1">See all low stock</Link>
                  </>
                ) : (
                  <p className="mt-2 text-(--muted-ink)">
                    {data.setup.products ? "Every product has more than 5 in stock." : "Products show up here when 5 or fewer are left."}
                  </p>
                )}
              </section>
            </div>
            <div className="flex min-w-0 flex-col gap-5">
              <section className="panel min-w-0 px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <h2 className="display text-3xl">Sales</h2>
                  <fieldset className="flex rounded-md border-[1.5px] border-(--edge) p-0.5">
                    <legend className="sr-only">Period</legend>
                    {RANGES.map((range) => (
                      <label key={range} className="relative cursor-pointer rounded-sm px-3 py-1.5 font-medium has-checked:bg-(--ink) has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--aubergine)">
                        <input
                          type="radio"
                          name="range"
                          className="absolute inset-0 m-0! size-full! cursor-pointer opacity-0"
                          checked={days === range}
                          onChange={() => setDays(range)}
                        />
                        {range} days
                      </label>
                    ))}
                  </fieldset>
                </div>
                <div className={cn("transition-opacity", loading && "opacity-50")} aria-busy={loading}>
                  <p className="mt-3 text-4xl font-bold">{money(data.current.revenue, shop.currency)}</p>
                  <p className="mb-7 mt-1 text-(--muted-ink)">
                    from {plural(data.current.orders, "order")}. {compare(data, shop.currency)}
                  </p>
                  <SalesChart series={data.series} currency={shop.currency} />
                </div>
              </section>

              <section className="panel min-w-0 px-2 py-5">
                <h2 className="display px-3 text-3xl">Best sellers</h2>
                {data.best_sellers.length ? (
                  <table className="table mt-2">
                    <caption className="sr-only">Best sellers in the last {data.days} days</caption>
                    <thead>
                      <tr><th scope="col">Product</th><th scope="col" className="num">Sold</th><th scope="col" className="num">Sales</th></tr>
                    </thead>
                    <tbody>
                      {data.best_sellers.map((item) => (
                        <tr key={item.name}>
                          <td className="[overflow-wrap:anywhere]">{item.name}</td>
                          <td className="num">{item.sold}</td>
                          <td className="num">{money(item.revenue, shop.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-2 px-3 text-(--muted-ink)">Nothing sold in the last {data.days} days.</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/** "Up 20% on the 30 days before ($80.00)." The percentage is only a rough guide. */
function compare({ current, previous, days }: Overview, currency: string) {
  const [now, before] = [Number(current.revenue), Number(previous.revenue)];
  if (!before) return `There were no sales in the ${days} days before.`;
  const change = Math.round(((now - before) / before) * 100);
  const direction = change > 0 ? `Up ${change}% on` : change < 0 ? `Down ${-change}% on` : "The same as";
  return `${direction} the ${days} days before (${money(previous.revenue, currency)}).`;
}

export default OverviewPage;
