"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import PageHeader from "../ui/PageHeader";
import DeliverySection from "./DeliverySection";
import SellerSection from "./SellerSection";
import { DetailsSection, LookSection, MessagesSection, PayOnDeliverySection, TaxSection } from "./sections";

const SettingsPage = () => {
  const t = useTranslations("platform.nav.items");
  const legal = useTranslations("aftersales.owner");
  return (
    <div className="max-w-3xl">
      <PageHeader title={t("myShop")} />
      <div className="flex flex-col gap-5">
        <DetailsSection />
        <LookSection />
        <DeliverySection />
        <PayOnDeliverySection />
        <TaxSection />
        <SellerSection />
        <section className="panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
          <h2 className="display text-3xl">{legal("legalPages")}</h2>
          <Link href="/dashboard/settings/legal" className="btn btn-secondary">{legal("editLegal")}</Link>
        </section>
        <MessagesSection />
      </div>
    </div>
  );
};

export default SettingsPage;
