"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useShop } from "../../platform/ShopContext";
import Notice from "../../platform/ui/Notice";

/** Says why the platform has closed the shop, and where to answer. */
const SuspensionNotice = () => {
  const { shop, may } = useShop();
  const t = useTranslations("operations.suspended");
  if (!shop.suspension) return null;
  return (
    <Notice
      tone="error"
      className="no-print mb-5"
      title={t("title")}
      action={may("manager") && <Link href="/dashboard/help" className="btn btn-primary">{t("write")}</Link>}
    >
      <p>{t("text")}</p>
      <p className="mt-2 font-semibold">{shop.suspension.ground_label}</p>
      <p className="whitespace-pre-line">{shop.suspension.reason}</p>
    </Notice>
  );
};

export default SuspensionNotice;
