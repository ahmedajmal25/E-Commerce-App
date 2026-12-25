"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import FindOrder from "./FindOrder";

/** The online withdrawal function: find the order, then choose what goes back. */
const Withdraw = () => {
  const t = useTranslations("aftersales.legal");
  const router = useRouter();
  return (
    <FindOrder
      title={t("withdraw")}
      text={t("withdrawText")}
      onFound={(order) => router.push(`/orders/${order.number}?return=1`)}
    />
  );
};

export default Withdraw;
