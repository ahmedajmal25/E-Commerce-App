"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import DateText from "@/components/store/DateText";
import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import { api } from "@/lib/client";
import type { Order } from "@/lib/types";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const PHOTOS = 4;

const OrderList = () => {
  const t = useTranslations("shop");
  const locale = useLocale(); // The API words the status, so a new language loads again.
  const describe = ([first, ...others]: Order["items"]) => {
    if (!first) return "";
    return others.length ? t("order.andMore", { name: first.name, count: others.length }) : first.name;
  };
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
  }, [load, locale]);

  if (failed) {
    return (
      <div className="space-y-4">
        <p role="alert">{t("order.listFailed")}</p>
        <Button onClick={load}>{t("common.tryAgain")}</Button>
      </div>
    );
  }
  if (!orders) return <p role="status" className="text-ink-soft">{t("order.listLoading")}</p>;
  if (!orders.length) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="max-w-prose">
          {t.rich("order.listEmpty", { link: (chunks) => <Link href="/orders" className="link">{chunks}</Link> })}
        </p>
        <Link href="/products" className={buttonStyles()}>{t("common.seeAllProducts")}</Link>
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
            <p className="font-medium">{order.refunded_at ? t("order.refundedLabel", { status: order.status_label }) : order.status_label}</p>
            <p><Price amount={order.total} currency={order.currency} /></p>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default OrderList;
