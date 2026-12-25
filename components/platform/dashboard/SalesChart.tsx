"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/lib/platform/useFormat";
import type { Overview } from "@/lib/manage-types";
import { sumMoney } from "@/lib/platform/format";
import { useState, type KeyboardEvent, type PointerEvent } from "react";

interface Bar {
  label: string;
  revenue: string;
  orders: number;
}

/** One bar a day, or one a week when days would be too thin to read. */
function toBars(
  series: Overview["series"],
  day: (date: string) => string,
  range: (from: string, to: string) => string
): Bar[] {
  if (series.length <= 31) {
    return series.map(({ date, ...rest }) => ({ ...rest, label: day(date) }));
  }
  const weeks: Bar[] = [];
  // Counted back from today, so only the oldest bar can be a part of a week.
  for (let end = series.length; end > 0; end -= 7) {
    const days = series.slice(Math.max(0, end - 7), end);
    weeks.unshift({
      label: range(day(days[0].date), day(days[days.length - 1].date)),
      revenue: sumMoney(days.map(({ revenue }) => revenue)),
      orders: days.reduce((sum, { orders }) => sum + orders, 0),
    });
  }
  return weeks;
}

/** Round axis values: 0, 50, 100, 150 rather than 0, 47, 94, 141. */
function axisTicks(highest: number) {
  const rough = highest / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? rough;
  const count = Math.ceil(highest / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

const SalesChart = ({ series, currency }: { series: Overview["series"]; currency: string }) => {
  const [active, setActive] = useState<number | null>(null);
  const t = useTranslations("platform.chart");
  const { money, day, locale } = useFormat();
  const bars = toBars(series, day, (from, to) => t("range", { from, to }));
  // Numbers are only used to draw; the amounts shown stay exact.
  const heights = bars.map(({ revenue }) => Number(revenue));
  const highest = Math.max(...heights);

  if (highest === 0) {
    return (
      <p className="grid h-56 place-items-center rounded-md bg-(--ground) px-6 text-center text-(--muted-ink)">
        {t("empty", { days: series.length })}
      </p>
    );
  }

  const ticks = axisTicks(highest);
  const top = ticks[ticks.length - 1];
  const axis = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: top >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: top < 3 ? 2 : 0,
  });
  const shown = active === null ? null : bars[active];

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * bars.length);
    setActive(Math.min(bars.length - 1, Math.max(0, index)));
  };
  const step = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((now) => Math.min(bars.length - 1, Math.max(0, (now ?? bars.length) + move)));
  };

  return (
    <figure>
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden className="relative h-52 text-right text-sm text-(--muted-ink)">
          {/* Sets the column's width; the labels themselves are placed freely. */}
          <span className="invisible">{axis.format(top)}</span>
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2 tabular-nums" style={{ bottom: `${(tick / top) * 100}%` }}>
              {axis.format(tick)}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={t("label")}
          className="relative h-52 touch-pan-y"
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setActive(null)}
          onKeyDown={step}
          onBlur={() => setActive(null)}
        >
          {ticks.map((tick) => (
            <div key={tick} aria-hidden className="absolute inset-x-0 border-t border-(--line)" style={{ bottom: `${(tick / top) * 100}%` }} />
          ))}
          <div aria-hidden className="absolute inset-0 flex items-end">
            {heights.map((height, i) => (
              <div key={i} className="flex h-full flex-1 items-end justify-center px-px">
                <div
                  className="w-full max-w-6 rounded-t-[4px]"
                  style={{
                    height: `${(height / top) * 100}%`,
                    background: active === i ? "var(--ink)" : "#7a4a90",
                  }}
                />
              </div>
            ))}
          </div>
          {shown && active !== null && (
            <div
              className="pointer-events-none absolute -top-3 z-10 w-max max-w-52 rounded-md bg-(--ink) px-3 py-2 text-[0.9375rem] leading-snug text-white"
              style={{
                left: `${((active + 0.5) / bars.length) * 100}%`,
                // Slides from its left edge to its right edge, so it stays in view.
                transform: `translateX(-${((active + 0.5) / bars.length) * 100}%)`,
              }}
            >
              <strong className="block text-lg">{money(shown.revenue, currency)}</strong>
              {t("orders", { count: shown.orders })}, {shown.label}
            </div>
          )}
          <p aria-live="polite" className="sr-only">
            {shown && `${shown.label}: ${money(shown.revenue, currency)}, ${t("orders", { count: shown.orders })}`}
          </p>
        </div>
        <div aria-hidden className="col-start-2 mt-2 flex justify-between text-sm text-(--muted-ink)">
          <span>{day(series[0].date)}</span>
          <span>{t("today")}</span>
        </div>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer py-1 text-[0.9375rem] font-semibold">{t("table")}</summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-md border border-(--line)">
          <table className="table">
            <caption className="sr-only">{t("caption")}</caption>
            <thead>
              <tr><th scope="col">{t("when")}</th><th scope="col" className="num">{t("ordersHead")}</th><th scope="col" className="num">{t("sales")}</th></tr>
            </thead>
            <tbody>
              {bars.map(({ label, orders, revenue }) => (
                <tr key={label}><td>{label}</td><td className="num">{orders}</td><td className="num">{money(revenue, currency)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
};

export default SalesChart;
