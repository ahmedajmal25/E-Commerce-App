"use client";

import { useMoney } from "./formats";

/** `currency` is only needed for old orders, which keep the one they were paid in. */
const Price = ({ amount, currency }: { amount: string; currency?: string }) => (
  <span className="tabular-nums">{useMoney()(amount, currency)}</span>
);

export default Price;
