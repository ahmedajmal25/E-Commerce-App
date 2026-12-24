"use client";

import { useStore } from "./StoreProvider";

/** `currency` is only needed for old orders, which keep the one they were paid in. */
const Price = ({ amount, currency }: { amount: string; currency?: string }) => {
  const store = useStore();
  return (
    <>
      {new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency ?? store.currency,
      }).format(Number(amount))}
    </>
  );
};

export default Price;
