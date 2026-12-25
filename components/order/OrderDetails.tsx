"use client";

import Totals from "@/components/cart/Totals";
import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import DateText from "@/components/store/DateText";
import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import type { Order } from "@/lib/types";
import Link from "next/link";
import OrderAgain from "./OrderAgain";
import OrderTimeline from "./OrderTimeline";
import Tracking from "./Tracking";

const HEADINGS: Record<Order["status"], string> = {
  pending: "We're waiting for your payment",
  paid: "Thank you, your order is confirmed",
  confirmed: "Thank you, your order is confirmed",
  shipped: "Your order is on its way",
  delivered: "Your order was delivered",
  cancelled: "This order was cancelled",
};

function headingOf({ status, refunded_at }: Order) {
  return refunded_at && status !== "cancelled" ? "Your payment was refunded" : HEADINGS[status];
}

/** Where the parcel is only matters once there will be one. */
const showsProgress = ({ status, refunded_at }: Order) =>
  status === "shipped" || status === "delivered" || ((status === "paid" || status === "confirmed") && !refunded_at);

const OrderDetails = ({ order, onRefresh }: { order: Order; onRefresh: () => void }) => (
  <div className="container-shop py-10">
    <h1 className="sign text-3xl sm:text-4xl">{headingOf(order)}</h1>
    <p className="mt-2 text-lg">
      Order <strong className="break-all">{order.number}</strong>, placed <DateText date={order.created_at} />
    </p>
    <div className="mt-4 max-w-prose space-y-4"><WhatNow order={order} onRefresh={onRefresh} /></div>

    <div className="mt-10 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1fr_24rem]">
      <div className="min-w-0 space-y-10">
        {showsProgress(order) && <OrderTimeline order={order} />}
        <Tracking order={order} />
        <section>
          <h2 className="mb-3 text-xl font-semibold">Items</h2>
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
      </div>

      <div className="space-y-6 rounded-shop bg-wash p-5 sm:p-6">
        <Totals of={order} currency={order.currency} />
        <div>
          <h2 className="font-semibold">Delivery address</h2>
          <address className="mt-1 break-words not-italic">
            {order.full_name}<br />
            {order.address}<br />
            {order.postal_code} {order.city}<br />
            {order.country}
          </address>
        </div>
        <div>
          <h2 className="font-semibold">Contact</h2>
          <p className="mt-1 break-all">{order.email}</p>
        </div>
        {order.note && (
          <div>
            <h2 className="font-semibold">Your note</h2>
            <p className="mt-1 break-words whitespace-pre-line">{order.note}</p>
          </div>
        )}
      </div>
    </div>
  </div>
);

/** What the status means for the shopper, and what they can do about it. */
const WhatNow = ({ order, onRefresh }: { order: Order; onRefresh: () => void }) => {
  const total = <Price amount={order.total} currency={order.currency} />;
  const refund = order.refunded_at && (
    <p>
      We refunded {total} on <DateText date={order.refunded_at} />. It can take a few days to reach your account.
    </p>
  );
  switch (order.status) {
    case "pending":
      return (
        <>
          <p>If you&apos;ve just paid, it can take a moment to come through. If you didn&apos;t finish paying, your cart is still there.</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={onRefresh}>Check again</Button>
            <Link className={buttonStyles({ look: "plain" })} href="/cart">Back to your cart</Link>
          </div>
        </>
      );
    case "cancelled":
      return refund || <p>You haven&apos;t been charged.</p>;
    case "paid":
      return refund || <p>We&apos;ve emailed the details to {order.email}, and we&apos;ll write again when it ships.</p>;
    case "confirmed":
      return <p>You pay {total} when it arrives. We&apos;ve emailed the details to {order.email}.</p>;
    default:
      return refund;
  }
};

export default OrderDetails;
