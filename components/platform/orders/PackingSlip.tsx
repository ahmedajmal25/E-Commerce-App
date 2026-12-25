"use client";

import type { ManagedOrder } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import { useNames } from "@/lib/platform/useNames";
import { useTranslations } from "next-intl";
import { useShop } from "../ShopContext";

/** Goes in the parcel. Only shows on paper, without prices in case it's a gift. */
const PackingSlip = ({ order }: { order: ManagedOrder }) => {
  const { shop } = useShop();
  const t = useTranslations("platform.orders");
  const { money, date } = useFormat();
  const { country } = useNames();
  const isUnpaid = order.payment_method === "delivery" && !order.paid_at && order.status !== "cancelled";
  return (
    <article className="print-only text-black" aria-hidden>
      <header className="flex items-start justify-between gap-8 border-b-2 border-black pb-4">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element -- served by Django */}
          {shop.logo && <img src={shop.logo} alt="" className="mb-2 h-16 object-contain" />}
          <p className="display text-4xl">{shop.name}</p>
        </div>
        <div className="text-right">
          <p className="font-bold">{order.number}</p>
          <p>{date(order.created_at)}</p>
        </div>
      </header>
      <div className="mt-6">
        <p className="font-bold">{order.pickup ? t("collects") : t("sendTo")}</p>
        <p className="[overflow-wrap:anywhere] text-xl leading-snug">
          {order.full_name}<br />
          {!order.pickup && (
            <>
              {order.address}<br />
              {order.postal_code} {order.city}<br />
              {country(order.country)}
            </>
          )}
        </p>
      </div>
      <table className="table mt-8">
        <thead><tr><th>{t("item")}</th><th className="num">{t("quantity")}</th></tr></thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}><td>{item.name}</td><td className="num text-xl font-bold">{item.quantity}</td></tr>
          ))}
        </tbody>
      </table>
      {isUnpaid && (
        <p className="mt-6 border-2 border-black p-3 text-xl font-bold">
          {t(order.pickup ? "collectOnPickup" : "collectOnDelivery", { amount: money(order.total, order.currency) })}
        </p>
      )}
      {order.note && <p className="mt-6"><strong>{t("note")}:</strong> {order.note}</p>}
      <footer className="mt-10 border-t border-black pt-3">
        {shop.returns_policy && <p className="whitespace-pre-line">{shop.returns_policy}</p>}
        {shop.contact_email && <p className="mt-2">{t("questions", { email: shop.contact_email })}</p>}
      </footer>
    </article>
  );
};

export default PackingSlip;
