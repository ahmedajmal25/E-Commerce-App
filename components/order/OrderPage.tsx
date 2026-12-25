"use client";

import Button from "@/components/form/Button";
import Message, { Loading } from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import { api, ApiError } from "@/lib/client";
import type { Order } from "@/lib/types";
import { useCallback, useEffect, useState } from "react";
import FindOrder from "./FindOrder";
import OrderDetails from "./OrderDetails";

/**
 * Where shoppers land after paying, and where emailed links lead. Those end in
 * "#<key>", which opens the order in a browser that has never seen it.
 */
const OrderPage = ({ number }: { number: string }) => {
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
  }, [ready, load]);

  if (order) return <OrderDetails order={order} onRefresh={load} />;
  if (problem === "unknown") {
    return (
      <FindOrder
        title="Is this your order?"
        text="Enter the email address it was placed with, and we'll open it."
        number={number}
        onFound={setOrder}
      />
    );
  }
  if (problem || (!ready && loadError)) {
    return (
      <Message title="We couldn't load this order">
        <p className="text-lg">Your order is safe. This is only about showing it.</p>
        <Button onClick={ready ? load : reload}>Try again</Button>
      </Message>
    );
  }
  return <Loading />;
};

export default OrderPage;
