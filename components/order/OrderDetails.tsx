"use client";

import Totals from "@/components/cart/Totals";
import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import { useCountryName, useDate, useMoney } from "@/components/store/formats";
import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import type { Order } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import AfterSales from "./AfterSales";
import OrderAgain from "./OrderAgain";
import OrderTimeline from "./OrderTimeline";
import Tracking from "./Tracking";

function headingKey({ status, refunded_at, pickup }: Order) {
  if (refunded_at && status !== "cancelled") return "refunded";
  if (status === "paid") return "confirmed";
  if (status === "shipped" && pickup) return "ready";
  if (status === "delivered" && pickup) return "collected";
  return status;
}

/** Where the parcel is only matters once there will be one. */
const showsProgress = ({ status, refunded_at }: Order) =>
  status === "shipped" || status === "delivered" || ((status === "paid" || status === "confirmed") && !refunded_at);

const OrderDetails = ({ order, onRefresh }: { order: Order; onRefresh: () => void }) => {
  const t = useTranslations("shop");
  const countryName = useCountryName();
  const date = useDate();
  return (
    <div className="container-shop pt-8 lg:pt-12">
      <h1 className="sign max-w-4xl text-3xl sm:text-5xl">{t(`order.${headingKey(order)}`)}</h1>
      <p className="mt-2 text-lg">
        {t.rich("order.placed", {
          number: order.number,
          b: (chunks) => <strong className="break-all">{chunks}</strong>,
          date: () => <time dateTime={order.created_at}>{date(order.created_at)}</time>,
        })}
      </p>
      <div className="mt-4 max-w-prose space-y-4"><WhatNow order={order} onRefresh={onRefresh} /></div>

      <div className="mt-10 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1fr_26rem]">
        <div className="min-w-0 space-y-10">
          {showsProgress(order) && <OrderTimeline order={order} />}
          <Tracking order={order} />
          <section>
            <h2 className="mb-3 text-xl font-semibold">{t("order.items")}</h2>
            <ul className="border-t border-line">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 border-b border-line py-4">
                  {item.image && (
                    <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-shop">
                      <ProductImage src={item.image} alt="" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    {item.slug ? (
                      <Link href={`/products/${item.slug}`} className="font-medium break-words hover:underline">{item.name}</Link>
                    ) : (
                      <span className="font-medium break-words">{item.name}</span>
                    )}
                    <p className="text-ink-soft">
                      {item.quantity} × <Price amount={item.price} currency={order.currency} />
                    </p>
                  </div>
                  <p className="font-semibold"><Price amount={item.subtotal} currency={order.currency} /></p>
                </li>
              ))}
            </ul>
            <OrderAgain number={order.number} />
          </section>
          {order.status !== "pending" && <AfterSales order={order} />}
        </div>

        <div className="space-y-6 rounded-card bg-tile p-5 sm:p-7">
          <Totals of={order} currency={order.currency} pickup={order.pickup} />
          {order.pickup ? (
            <div>
              <h2 className="font-semibold">{t("order.pickupAddress")}</h2>
              <address className="mt-1 break-words whitespace-pre-line not-italic">{order.pickup_address}</address>
              <p className="mt-1 break-words">{t("order.collectedBy", { name: order.full_name })}</p>
            </div>
          ) : (
            <div>
              <h2 className="font-semibold">{t("order.deliveryAddress")}</h2>
              <address className="mt-1 break-words not-italic">
                {order.full_name}<br />
                {order.address}<br />
                {order.postal_code} {order.city}<br />
                {countryName(order.country)}
              </address>
            </div>
          )}
          <div>
            <h2 className="font-semibold">{t("order.contact")}</h2>
            <p className="mt-1 break-all">{order.email}</p>
            {order.phone && <p className="break-all">{order.phone}</p>}
          </div>
          {order.note && (
            <div>
              <h2 className="font-semibold">{t("order.yourNote")}</h2>
              <p className="mt-1 break-words whitespace-pre-line">{order.note}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** What the status means for the shopper, and what they can do about it. */
const WhatNow = ({ order, onRefresh }: { order: Order; onRefresh: () => void }) => {
  const t = useTranslations("shop.order");
  const money = useMoney();
  const date = useDate();
  const values = { total: money(order.total, order.currency), email: order.email };
  const refund = order.refunded_at && (
    <p>
      {t.rich("refundText", {
        ...values,
        date: () => <time dateTime={order.refunded_at ?? ""}>{date(order.refunded_at ?? "")}</time>,
      })}
    </p>
  );
  const ready = order.pickup && <p>{t("bringNumber", { number: order.number })}</p>;
  switch (order.status) {
    case "pending":
      return (
        <>
          <p>{t("pendingText")}</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={onRefresh}>{t("checkAgain")}</Button>
            <Link className={buttonStyles({ look: "plain" })} href="/cart">{t("seeCart")}</Link>
          </div>
        </>
      );
    case "cancelled":
      return refund || <p>{t("notCharged")}</p>;
    case "paid":
      return refund || <p>{t(order.pickup ? "paidPickupText" : "paidText", values)}</p>;
    case "confirmed":
      return <p>{t(order.pickup ? "payAtPickup" : "payOnArrival", values)}</p>;
    case "shipped":
      return refund || ready || null;
    default:
      return refund || null;
  }
};

export default OrderDetails;
