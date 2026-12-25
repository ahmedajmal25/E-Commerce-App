"use client";

import { useTranslations } from "next-intl";
import type { ShopSettings } from "@/lib/manage-types";
import { request } from "@/lib/platform/request";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PayOnDeliverySection } from "../settings/sections";
import { useShop } from "../ShopContext";
import StripeConnect from "../StripeConnect";
import Notice from "../ui/Notice";
import PageHeader from "../ui/PageHeader";
import { useToaster } from "../ui/Toaster";
import { PaymentNotice } from "./Notices";

const PaymentsPage = ({ justConnected }: { justConnected: boolean }) => {
  const t = useTranslations("platform.payments");
  const { shop, setShop } = useShop();
  const { sayError } = useToaster();
  const [checking, setChecking] = useState(justConnected);

  // Stripe sends the owner back here; ask it how the account stands now.
  useEffect(() => {
    if (!justConnected) return;
    let ignore = false;
    request<ShopSettings>("manage/payments/refresh", "POST")
      .then((next) => !ignore && setShop(next))
      .catch((error) => !ignore && sayError(error))
      .finally(() => !ignore && setChecking(false));
    return () => {
      ignore = true;
    };
    // setShop and sayError never change; only the return from Stripe matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justConnected]);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("title")} />
      <div className="flex flex-col gap-5">
        <PaymentNotice />
        {justConnected && !shop.is_published && (
          <Notice action={<Link href="/start" className="btn btn-secondary">{t("back")}</Link>}>
            {t("unpublished")}
          </Notice>
        )}
        <section className="panel p-5 sm:p-7">
          <h2 className="display mb-4 text-3xl">{t("cards")}</h2>
          {checking ? <p role="status">{t("checking")}</p> : <StripeConnect />}
        </section>
        <PayOnDeliverySection />
      </div>
    </div>
  );
};

export default PaymentsPage;
