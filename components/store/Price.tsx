"use client";

import { useStore } from "./StoreProvider";

/** `currency` is only needed for old orders, which keep the one they were paid in. */
const Price = ({ amount, currency }: { amount: string; currency?: string }) => {
  const { shop } = useStore();
  return (
    <span className="tabular-nums">
      {new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency ?? shop.currency,
      }).format(Number(amount))}
    </span>
  );
};

export default Price;
