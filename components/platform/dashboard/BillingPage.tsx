"use client";

import { useFormat } from "@/lib/platform/useFormat";
import type { ShopSettings } from "@/lib/manage-types";
import { daysUntil, formatDate, plural } from "@/lib/platform/format";
import { leaveFor } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";

const BillingPage = () => {
  const { shop, setShop, platform } = useShop();
  const { say, sayError } = useToaster();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      sayError(error);
    }
    running.current = false;
    setBusy(false);
  };

  const subscribe = () =>
    run(async () => {
      const { url } = await request<{ url: string }>("manage/billing/subscribe", "POST");
      if (!platform.demo_payments) return leaveFor(url);
      setShop(await request<ShopSettings>("manage/shop"));
      say("You're subscribed");
    });

  const manage = () =>
    run(async () => {
      const { url } = await request<{ url: string }>("manage/billing/portal", "POST");
      await leaveFor(url);
    });

  const checkAgain = () =>
    run(async () => {
      const next = await request<ShopSettings>("manage/shop");
      setShop(next);
      say(next.plan === shop.plan ? "Nothing has changed yet" : "Your plan is up to date");
    });

  const { planPrice } = useFormat();
  const isSubscribed = shop.plan === "active" || shop.plan === "past_due";

  return (
    <div className="max-w-3xl">
      <PageHeader title="Billing" />
      <section className="panel p-5 sm:p-7">
        <h2 className="display text-4xl">{heading(shop)}</h2>
        <p className="mt-3 max-w-prose text-lg">{explanation(shop, planPrice(platform))}</p>

        {shop.plan !== "complimentary" && (
          <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
            {!isSubscribed && <Button busy={busy} onClick={subscribe}>Subscribe for {planPrice(platform)}</Button>}
            {isSubscribed && !platform.demo_payments && (
              <Button busy={busy} onClick={manage}>
                {shop.plan === "past_due" ? "Update your card" : "Change card, see invoices or cancel"}
              </Button>
            )}
          </div>
        )}
        {platform.demo_payments && shop.plan !== "complimentary" && (
          <p className="mt-4 text-(--muted-ink)">
            {isSubscribed
              ? "This is a demo plan, so there are no invoices or card to manage."
              : "Demo mode: this turns the plan on at once, and no money moves."}
          </p>
        )}
        {!isSubscribed && !platform.demo_payments && shop.plan !== "complimentary" && (
          <p className="mt-4 text-(--muted-ink)">
            Just paid? It can take a minute to show here.{" "}
            <button type="button" className="link" onClick={checkAgain}>Check again</button>
          </p>
        )}
      </section>
    </div>
  );
};

function heading(shop: ShopSettings) {
  if (shop.plan === "trialing") return shop.plan_is_current ? "Free trial" : "Your free trial has ended";
  return {
    complimentary: "This shop is on the house",
    active: "You're subscribed",
    past_due: "Payment overdue",
    cancelled: "Your plan has ended",
  }[shop.plan];
}

function explanation(shop: ShopSettings, price: string) {
  switch (shop.plan) {
    case "complimentary":
      return "You never pay for it, and nothing here needs doing.";
    case "active":
      return `Your plan is ${price}. Your shop can take orders for as long as it runs.`;
    case "past_due":
      return "Your last payment didn't go through. Update your card and we'll try again. Your shop takes orders in the meantime.";
    case "cancelled":
      return "Your shop is still online, but customers can't order. Your products, orders and settings are all here. Subscribe to take orders again.";
    case "trialing":
      return shop.plan_is_current
        ? `You have ${plural(daysUntil(shop.trial_ends_at), "day")} left, until ${formatDate(shop.trial_ends_at)}. After that your shop stays online, but customers can't order until you subscribe.`
        : `It ended on ${formatDate(shop.trial_ends_at)}. Your shop is still online, but customers can't order. Your products, orders and settings are all here. Subscribe to take orders again.`;
  }
}

export default BillingPage;
