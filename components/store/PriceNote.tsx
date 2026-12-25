"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useStore } from "./StoreProvider";

/** What the law wants next to a price: how VAT and delivery count. */
const PriceNote = ({ content, className }: { content?: string; className?: string }) => {
  const t = useTranslations("aftersales.price");
  const { shop } = useStore();
  const key = shop.small_business ? "noVat" : shop.prices_include_tax ? "withVat" : Number(shop.tax_rate) ? "plusVat" : "delivery";
  return (
    <p className={`text-sm text-ink-soft ${className ?? ""}`}>
      {content && <span className="block">{t("content", { content })}</span>}
      {t.rich(key, { link: (chunks) => <Link href="/legal/delivery" className="link">{chunks}</Link> })}
    </p>
  );
};

export default PriceNote;
