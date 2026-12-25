"use client";

import { useTranslations } from "next-intl";
import PageHeader from "../ui/PageHeader";
import DeliverySection from "./DeliverySection";
import { DetailsSection, LookSection, MessagesSection, PayOnDeliverySection, TaxSection } from "./sections";

const SettingsPage = () => {
  const t = useTranslations("platform.nav.items");
  return (
    <div className="max-w-3xl">
      <PageHeader title={t("myShop")} />
      <div className="flex flex-col gap-5">
        <DetailsSection />
        <LookSection />
        <DeliverySection />
        <PayOnDeliverySection />
        <TaxSection />
        <MessagesSection />
      </div>
    </div>
  );
};

export default SettingsPage;
