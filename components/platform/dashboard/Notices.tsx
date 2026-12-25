"use client";

import { daysUntil } from "@/lib/platform/format";
import { hasWayToPay } from "@/lib/platform/shop";
import { useLoad } from "@/lib/platform/useLoad";
import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useShop } from "../ShopContext";
import Notice from "../ui/Notice";

const REMIND_FROM = 5; // Days before the trial ends.

/** Only speaks up when the plan needs attention. */
export const PlanNotice = () => {
  const { shop, platform, may } = useShop();
  const t = useTranslations("platform.notices");
  const { date, planPrice } = useFormat();
  // Only the owner can do something about the plan.
  if (!may("owner")) return null;
  const billing = (label: string) => (
    <Link href="/dashboard/billing" className="btn btn-primary">{label}</Link>
  );

  if (shop.plan === "past_due") {
    return (
      <Notice tone="error" className="no-print mb-5" title={t("pastDue")} action={billing(t("updateCard"))}>
        {t("pastDueText")}
      </Notice>
    );
  }
  if (!shop.plan_is_current) {
    return (
      <Notice
        tone="error"
        className="no-print mb-5"
        title={shop.plan === "trialing" ? t("trialEnded") : t("planEnded")}
        action={billing(t("subscribe"))}
      >
        {t("endedText", { price: planPrice(platform) })}
      </Notice>
    );
  }
  if (shop.plan === "trialing" && daysUntil(shop.trial_ends_at) <= REMIND_FROM) {
    return (
      <Notice tone="warning" className="no-print mb-5" title={t("endsIn", { days: daysUntil(shop.trial_ends_at) })} action={billing(t("subscribe"))}>
        {t("endsInText", { date: date(shop.trial_ends_at) })}
      </Notice>
    );
  }
  return null;
};

/** Selling much to other EU countries changes which VAT applies. */
export const CrossBorderNotice = () => {
  const { may } = useShop();
  return may("manager") ? <CrossBorderWarning /> : null;
};

const CrossBorderWarning = () => {
  const t = useTranslations("aftersales.crossBorder");
  const { money } = useFormat();
  const { data } = useLoad<{ warning: { over: boolean; amount: string; year: number } | null }>("manage/cross-border");
  const warning = data?.warning;
  if (!warning) return null;
  const values = { amount: money(warning.amount, "EUR"), year: String(warning.year), limit: money("10000", "EUR") };
  return (
    <Notice tone="warning" className="no-print mb-5" title={t(warning.over ? "overTitle" : "nearTitle", values)}>
      {t(warning.over ? "over" : "near", values)}
    </Notice>
  );
};

export const PaymentNotice = () => {
  const { shop, platform } = useShop();
  const t = useTranslations("platform.notices");
  if (hasWayToPay(shop, platform)) return null;
  return (
    <Notice
      tone="warning"
      title={t("noWay")}
      action={<Link href="/dashboard/payments" className="btn btn-primary">{t("setUp")}</Link>}
    >
      {t("noWayText")}
    </Notice>
  );
};
