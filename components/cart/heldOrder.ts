"use client";

import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { CartLine, Order } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

// Going to the payment page sets the stock aside. A shopper who comes back
// without paying would then find their own last item "sold out" in their cart.
// So we remember that order, and count what it holds as still available to them.
const KEY = "held-order";

export const rememberHeldOrder = (number: string) => sessionStorage.setItem(KEY, number);

/** Returns a function that says what's wrong with a line in the cart, or "". */
export function useCartProblems() {
  const t = useTranslations("shop.cart");
  const { cart } = useStore();
  const [held, setHeld] = useState<Order["items"]>([]);
  const unavailable = cart?.items.some((item) => !item.available) ?? false;

  useEffect(() => {
    const number = sessionStorage.getItem(KEY);
    if (!unavailable || !number) return;
    api<Order>(`orders/${encodeURIComponent(number)}`).then(
      (order) => setHeld(order.status === "pending" ? order.items : []),
      () => setHeld([])
    );
  }, [unavailable]);

  return ({ available, product, quantity }: CartLine) => {
    if (available) return "";
    const mine = held.find(({ slug }) => slug === product.slug)?.quantity ?? 0;
    if (mine && product.stock + mine >= quantity) return "";
    return product.stock ? t("onlyLeft", { count: product.stock }) : t("gone");
  };
}
