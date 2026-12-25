"use client";

import { useTranslations } from "next-intl";
import { leaveFor } from "@/lib/platform/paths";
import { request } from "@/lib/platform/request";
import { useState } from "react";
import { useShop } from "./ShopContext";
import Button from "./ui/Button";
import Notice from "./ui/Notice";
import { useToaster } from "./ui/Toaster";

/** Where card payments stand, with the button for whatever comes next. */
const StripeConnect = () => {
  const t = useTranslations("platform.stripe");
  const { shop, platform } = useShop();
  const { sayError } = useToaster();
  const [busy, setBusy] = useState(false);

  const connect = async () => {
    setBusy(true);
    try {
      const { url } = await request<{ url: string }>("manage/payments/connect", "POST");
      await leaveFor(url);
    } catch (error) {
      sayError(error);
    }
    setBusy(false);
  };

  if (shop.stripe_ready) {
    return (
      <Notice tone="success" title={t("yes")}>
        {t("own")}{" "}
        <a className="link" href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">dashboard.stripe.com</a>
      </Notice>
    );
  }
  if (shop.plan === "complimentary" && !platform.demo_payments) {
    return (
      <Notice tone="success" title={t("yes")}>
        {t("platformAccount", { name: platform.name })}
      </Notice>
    );
  }
  if (platform.demo_payments) {
    return <Notice title={t("demo")}>{t("demoText")}</Notice>;
  }
  return (
    <div className="flex flex-col items-start gap-4">
      {shop.stripe_account_id ? (
        <Notice tone="warning" title={t("more")} className="w-full">{t("moreText")}</Notice>
      ) : (
        <p>{t("intro")}</p>
      )}
      <Button busy={busy} onClick={connect}>
        {shop.stripe_account_id ? t("continue") : t("connect")}
      </Button>
    </div>
  );
};

export default StripeConnect;
