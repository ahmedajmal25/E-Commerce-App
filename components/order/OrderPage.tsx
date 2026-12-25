"use client";

import Button from "@/components/form/Button";
import Message, { Loading } from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import { api, ApiError } from "@/lib/client";
import type { Order } from "@/lib/types";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import FindOrder from "./FindOrder";
import OrderDetails from "./OrderDetails";

/**
 * Where shoppers land after paying, and where emailed links lead. Those end in
 * "#<key>", which opens the order in a browser that has never seen it.
 */
const OrderPage = ({ number }: { number: string }) => {
  const t = useTranslations("shop");
  const locale = useLocale(); // The API words the status, so a new language loads again.
  const { user, loadError, reload } = useStore();
  const [order, setOrder] = useState<Order>();
  const [problem, setProblem] = useState<"unknown" | "failed">();
  const ready = user !== undefined; // By now we also have the cookie POST requests need.

  const load = useCallback(async () => {
    const path = `orders/${number}`;
    const key = window.location.hash.slice(1);
    setProblem(undefined);
    try {
      if (key) {
        await api(`${path}/lookup`, "POST", { key });
        // Out of the address bar, so it isn't shared by accident.
        window.history.replaceState(null, "", window.location.pathname);
      }
      setOrder(await api<Order>(`${path}/refresh`, "POST"));
      await reload(); // Paying empties the cart.
    } catch (error) {
      setProblem(error instanceof ApiError && error.status === 404 ? "unknown" : "failed");
    }
  }, [number, reload]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load, locale]);

  if (order) return <OrderDetails order={order} onRefresh={load} />;
  if (problem === "unknown") {
    return (
      <FindOrder
        title={t("order.isYours")}
        text={t("order.isYoursText")}
        number={number}
        onFound={setOrder}
      />
    );
  }
  if (problem || (!ready && loadError)) {
    return (
      <Message title={t("order.failed")}>
        <p className="text-lg">{t("order.failedText")}</p>
        <Button onClick={ready ? load : reload}>{t("common.tryAgain")}</Button>
      </Message>
    );
  }
  return <Loading />;
};

export default OrderPage;
