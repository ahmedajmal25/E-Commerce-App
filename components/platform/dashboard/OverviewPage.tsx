"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/lib/platform/useFormat";
import type { Overview } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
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
  const t = useTranslations("platform.overview");
  const { money } = useFormat();
  // The percentage is only a rough guide.
  const compare = ({ current, previous, days }: Overview, currency: string) => {
    const [now, before] = [Number(current.revenue), Number(previous.revenue)];
    if (!before) return t("noneBefore", { days });
    const change = Math.round(((now - before) / before) * 100);
    const key = change > 0 ? "up" : change < 0 ? "down" : "same";
    return t(key, { change: Math.abs(change), days, amount: money(previous.revenue, currency) });
  };
  const { shop, may } = useShop();
  // Helpers see no revenue, and can't change the shop.
  const manager = may("manager");
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useLoad<Overview>(`manage/overview?days=${days}`);

  return (
    <>
      <PageHeader title={t("title")} />
      <PlanNotice />
      {error && <LoadFailed error={error} onRetry={reload} />}
      {!data ? (
        !error && <div className="panel"><LoadingRows /></div>
      ) : (
        <div className="flex flex-col gap-5">
          {may("owner") && <PaymentNotice />}
          {manager && <ShopStatus hasProducts={data.setup.products} onChange={reload} />}
          {may("owner") && <SetupChecklist setup={data.setup} />}

          <div className={cn("grid items-start gap-5", manager && "lg:grid-cols-[17rem_minmax(0,1fr)]")}>
            <div className="flex min-w-0 flex-col gap-5">
              <Link href="/dashboard/orders?status=to_ship" className={cn("price-card flex flex-col gap-1 px-5 pb-6 pt-6 hover:underline", !data.to_ship && "bg-white!")}>
                <span className="display text-8xl">{data.to_ship}</span>
                <span className="text-xl font-bold leading-tight">
                  {t("toShip", { count: data.to_ship })}
                </span>
              </Link>

              <section className="panel min-w-0 px-5 py-5">
                <h2 className="display text-3xl">{t("low")}</h2>
                {data.low_stock.length ? (
                  <>
                    <ul className="mt-2 divide-y divide-(--line)">
                      {data.low_stock.map(({ id, name, option, stock }) => (
                        <li key={id} className="flex items-center justify-between gap-4 py-2.5">
                          <Link href={manager ? `/dashboard/products/${id}` : "/dashboard/stock"} className="link min-w-0 [overflow-wrap:anywhere]">
                            {fullName({ name, option })}
                          </Link>
                          <Badge tone={stock ? "todo" : "bad"}>{stock ? t("left", { stock }) : t("soldOut")}</Badge>
                        </li>
                      ))}
                    </ul>
                    <Link href="/dashboard/products?status=low" className="link mt-3 inline-block py-1">{t("seeLow")}</Link>
                  </>
                ) : (
                  <p className="mt-2 text-(--muted-ink)">
                    {data.setup.products ? t("allStocked") : t("lowEmpty")}
                  </p>
                )}
              </section>
            </div>
            {manager && <div className="flex min-w-0 flex-col gap-5">
              <section className="panel min-w-0 px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <h2 className="display text-3xl">{t("sales")}</h2>
                  <fieldset className="flex rounded-md border-[1.5px] border-(--edge) p-0.5">
                    <legend className="sr-only">{t("period")}</legend>
                    {RANGES.map((range) => (
                      <label key={range} className="relative cursor-pointer rounded-sm px-3 py-1.5 font-medium has-checked:bg-(--ink) has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--aubergine)">
                        <input
                          type="radio"
                          name="range"
                          className="absolute inset-0 m-0! size-full! cursor-pointer opacity-0"
                          checked={days === range}
                          onChange={() => setDays(range)}
                        />
                        {t("days", { days: range })}
                      </label>
                    ))}
                  </fieldset>
                </div>
                <div className={cn("transition-opacity", loading && "opacity-50")} aria-busy={loading}>
                  <p className="mt-3 text-4xl font-bold">{money(data.current.revenue, shop.currency)}</p>
                  <p className="mb-7 mt-1 text-(--muted-ink)">
                    {t("fromOrders", { count: data.current.orders })} {compare(data, shop.currency)}
                  </p>
                  <SalesChart series={data.series} currency={shop.currency} />
                </div>
              </section>

              <section className="panel min-w-0 px-2 py-5">
                <h2 className="display px-3 text-3xl">{t("best")}</h2>
                {data.best_sellers.length ? (
                  <table className="table mt-2">
                    <caption className="sr-only">{t("bestCaption", { days: data.days })}</caption>
                    <thead>
                      <tr><th scope="col">{t("product")}</th><th scope="col" className="num">{t("sold")}</th><th scope="col" className="num">{t("sales")}</th></tr>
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
                  <p className="mt-2 px-3 text-(--muted-ink)">{t("nothingSold", { days: data.days })}</p>
                )}
              </section>
            </div>}
          </div>
        </div>
      )}
    </>
  );
};

export default OverviewPage;
