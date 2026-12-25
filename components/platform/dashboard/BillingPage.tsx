"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/lib/platform/useFormat";
import type { ShopSettings } from "@/lib/manage-types";
import { daysUntil } from "@/lib/platform/format";
import { leaveFor } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { useRef, useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";

const BillingPage = () => {
  const t = useTranslations("platform.billing");
  const { date } = useFormat();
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
      say(t("subscribedNow"));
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
      say(next.plan === shop.plan ? t("nothing") : t("upToDate"));
    });

  const { planPrice } = useFormat();
  const days = daysUntil(shop.trial_ends_at);
  const ends = date(shop.trial_ends_at);
  const trialRuns = shop.plan === "trialing" && shop.plan_is_current;
  const heading = () => {
    if (shop.plan !== "trialing") return t(`heading.${shop.plan}`);
    return t(trialRuns ? "heading.trialing" : "heading.trialEnded");
  };
  const explanation = (price: string) => {
    if (shop.plan !== "trialing") return t(`text.${shop.plan}`, { price });
    return t(trialRuns ? "text.trialing" : "text.trialEnded", { days, date: ends });
  };
  const isSubscribed = shop.plan === "active" || shop.plan === "past_due";

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("title")} />
      <section className="panel p-5 sm:p-7">
        <h2 className="display text-4xl">{heading()}</h2>
        <p className="mt-3 max-w-prose text-lg">{explanation(planPrice(platform))}</p>

        {shop.plan !== "complimentary" && (
          <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
            {!isSubscribed && <Button busy={busy} onClick={subscribe}>{t("subscribeFor", { price: planPrice(platform) })}</Button>}
            {isSubscribed && !platform.demo_payments && (
              <Button busy={busy} onClick={manage}>
                {shop.plan === "past_due" ? t("updateCard") : t("manage")}
              </Button>
            )}
          </div>
        )}
        {platform.demo_payments && shop.plan !== "complimentary" && (
          <p className="mt-4 text-(--muted-ink)">
            {isSubscribed
              ? t("demoActive")
              : t("demo")}
          </p>
        )}
        {!isSubscribed && !platform.demo_payments && shop.plan !== "complimentary" && (
          <p className="mt-4 text-(--muted-ink)">
            {t("justPaid")}{" "}
            <button type="button" className="link" onClick={checkAgain}>{t("checkAgain")}</button>
          </p>
        )}
      </section>
    </div>
  );
};

export default BillingPage;
