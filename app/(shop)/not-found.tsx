import { buttonStyles } from "@/components/form/buttonStyles";
import SearchForm from "@/components/shell/SearchForm";
import SwingTag from "@/components/store/SwingTag";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";

export default function NotFound() {
  const t = useTranslations("shop");
  return (
    <SwingTag title={t("states.missingTitle")}>
      <title>{t("states.missingTitle")}</title>
      <p className="max-w-prose text-lg">
        {t("states.missingText")}
      </p>
      <div className="w-full max-w-md"><Suspense><SearchForm /></Suspense></div>
      <Link href="/products" className={buttonStyles()}>{t("common.seeAllProducts")}</Link>
    </SwingTag>
  );
}
