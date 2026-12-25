"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import DateText from "@/components/store/DateText";
import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import { api } from "@/lib/client";
import type { Order } from "@/lib/types";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const PHOTOS = 4;

function describe([first, ...others]: Order["items"]) {
  if (!first) return "";
  return others.length ? `${first.name} and ${others.length} more` : first.name;
}

const OrderList = () => {
  const [orders, setOrders] = useState<Order[]>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setOrders(await api<Order[]>("orders"));
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (failed) {
    return (
      <div className="space-y-4">
        <p role="alert">We couldn&apos;t load your orders.</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!orders) return <p role="status" className="text-ink-soft">Loading your orders…</p>;
  if (!orders.length) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="max-w-prose">
          You haven&apos;t ordered here with this account yet. If you checked out without signing in,{" "}
          <Link href="/orders" className="link">find the order by its number</Link>.
        </p>
        <Link href="/products" className={buttonStyles()}>See all products</Link>
      </div>
    );
  }
  return (
    <ul className="border-t border-line">
      {orders.map((order) => (
        <li key={order.number} className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line py-5">
          <div className="min-w-52 flex-1">
            <Link href={`/orders/${order.number}`} className="link font-semibold break-all">{order.number}</Link>
            <p className="break-words">{describe(order.items)}</p>
            <p className="text-ink-soft"><DateText date={order.created_at} /></p>
          </div>
          <div className="flex gap-1.5" aria-hidden>
            {order.items.filter(({ image }) => image).slice(0, PHOTOS).map((item) => (
              <span key={item.id} className="relative h-14 w-11 overflow-hidden rounded-[2px]">
                <ProductImage src={item.image} alt="" />
              </span>
            ))}
          </div>
          <div className="w-40 sm:text-right">
            <p className="font-medium">{order.status_label}{order.refunded_at && ", refunded"}</p>
            <p><Price amount={order.total} currency={order.currency} /></p>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default OrderList;
