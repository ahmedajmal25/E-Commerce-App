"use client";

import { daysUntil, formatDate, plural } from "@/lib/platform/format";
import { hasWayToPay } from "@/lib/platform/shop";
import Link from "next/link";
import { useShop } from "../ShopContext";
import Notice from "../ui/Notice";

const REMIND_FROM = 5; // Days before the trial ends.

/** Only speaks up when the plan needs attention. */
export const PlanNotice = () => {
  const { shop, platform } = useShop();
  const billing = (label: string) => (
    <Link href="/dashboard/billing" className="btn btn-primary">{label}</Link>
  );

  if (shop.plan === "past_due") {
    return (
      <Notice tone="error" className="no-print mb-5" title="Your last payment didn't go through." action={billing("Update your card")}>
        Your shop still takes orders while we try the card again. If it keeps failing, ordering stops.
      </Notice>
    );
  }
  if (!shop.plan_is_current) {
    return (
      <Notice
        tone="error"
        className="no-print mb-5"
        title={shop.plan === "trialing" ? "Your free trial has ended." : "Your plan has ended."}
        action={billing("Subscribe")}
      >
        Customers can look around your shop, but they can&apos;t order. Subscribe for {platform.price} to
        take orders again.
      </Notice>
    );
  }
  if (shop.plan === "trialing" && daysUntil(shop.trial_ends_at) <= REMIND_FROM) {
    return (
      <Notice tone="warning" className="no-print mb-5" title={`Your free trial ends in ${plural(daysUntil(shop.trial_ends_at), "day")}.`} action={billing("Subscribe")}>
        After {formatDate(shop.trial_ends_at)} customers can&apos;t order until you subscribe.
      </Notice>
    );
  }
  return null;
};

export const PaymentNotice = () => {
  const { shop, platform } = useShop();
  if (hasWayToPay(shop, platform)) return null;
  return (
    <Notice
      tone="warning"
      title="Customers have no way to pay."
      action={<Link href="/dashboard/payments" className="btn btn-primary">Set up payments</Link>}
    >
      Connect Stripe to take cards, or turn on pay on delivery. Until then nobody can order.
    </Notice>
  );
};
