"use client";

import CartSummary from "@/components/cart/CartSummary";
import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import { api, errorMessage } from "@/lib/client";
import type { Order } from "@/lib/types";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import MiniProductCard from "./MiniProductCard";

const HEADINGS = {
  pending: "We're waiting for your payment.",
  paid: "Thank you! Your order is confirmed.",
  confirmed: "Thank you! You pay when your order is delivered.",
  shipped: "Your order is on its way.",
  delivered: "Your order was delivered.",
  cancelled: "This order was cancelled.",
};

/** Also where shoppers land after paying, so it asks for the latest status. */
const OrderDetails = ({ number }: { number: string }) => {
  const { reload } = useStore();
  const [order, setOrder] = useState<Order>();
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      setOrder(await api<Order>(`orders/${encodeURIComponent(number)}/refresh`, "POST"));
      await reload(); // Paying empties the cart.
    } catch (error) {
      setError(errorMessage(error));
    }
  }, [number, reload]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (error) {
    return (
      <Message title="We couldn't load this order.">
        <p className="text-gray-600">{error}</p>
        <button className="default-btn" onClick={refresh}>Try again</button>
      </Message>
    );
  }
  if (!order) return <Message title="Loading…" />;

  return (
    <div className="main-max-width padding-x mx-auto py-9">
      <h1 className="font-semibold text-2xl text-gray-800">{HEADINGS[order.status]}</h1>
      <p className="text-gray-600 mt-2 mb-6">Order {order.number}</p>
      {order.status === "pending" && (
        <div className="flex flex-wrap gap-4 mb-6">
          <button className="default-btn" onClick={refresh}>Check again</button>
          <Link className="wish-btn" href="/cart">Back to cart</Link>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-8">
        <div className="lg:flex-1 max-lg:w-full space-y-6 min-w-0">
          <div className="flex flex-wrap gap-4">
            {order.items.map((item) => (
              <MiniProductCard key={item.id} {...item} currency={order.currency} />
            ))}
          </div>
          <div>
            <h2 className="font-semibold mb-2">Delivery address</h2>
            <address className="not-italic text-gray-600 leading-6">
              {order.full_name}<br />
              {order.address}<br />
              {order.postal_code} {order.city}<br />
              {order.country}
            </address>
          </div>
        </div>
        <CartSummary cart={order} currency={order.currency} />
      </div>
    </div>
  );
};

export default OrderDetails;
