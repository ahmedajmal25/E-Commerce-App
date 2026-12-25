"use client";

import Price from "@/components/store/Price";
import type { Cart, Order } from "@/lib/types";
import { useStore } from "@/components/store/StoreProvider";
import { useLocale, useTranslations } from "next-intl";

interface Props {
  of: Pick<Cart | Order, "subtotal" | "discount" | "shipping" | "tax" | "tax_included" | "total" | "tax_lines"> & { small_business?: boolean };
  discountCode?: string | null;
  /** For orders, which keep the currency they were placed in. */
  currency?: string;
  pickup?: boolean;
}

const Totals = ({ of, discountCode, currency, pickup }: Props) => {
  const t = useTranslations("shop.totals");
  const money = (amount: string) => <Price amount={amount} currency={currency} />;
  const hasTax = Number(of.tax) > 0;
  const vat = useTranslations("aftersales.price");
  const locale = useLocale();
  const { shop } = useStore();
  const percent = (rate: string) =>
    new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(Number(rate) / 100);
  const rates = (of.tax_lines ?? []).filter((line) => Number(line.tax) > 0);
  return (
    <dl className="space-y-2">
      <Row label={t("subtotal")}>{money(of.subtotal)}</Row>
      {Number(of.discount) > 0 && (
        <Row label={discountCode ? t("discountWith", { code: discountCode }) : t("discount")}>{money(`-${of.discount}`)}</Row>
      )}
      <Row label={pickup ? t("pickup") : t("delivery")}>{Number(of.shipping) ? money(of.shipping) : t("free")}</Row>
      {!of.tax_included && rates.map((line) => (
        <Row key={line.rate} label={vat("vatAdded", { rate: percent(line.rate) })}>{money(line.tax)}</Row>
      ))}
      <div className="border-t border-line pt-3">
        <Row label={t("total")} className="text-xl font-semibold">{money(of.total)}</Row>
        {of.tax_included && rates.map((line) => (
          <Row key={line.rate} label={vat("vatIncluded", { rate: percent(line.rate) })} className="mt-1 text-sm text-ink-soft">{money(line.tax)}</Row>
        ))}
        {!hasTax && (of.small_business ?? shop.small_business) && (
          <p className="mt-1 text-sm text-ink-soft">{vat("smallBusiness")}</p>
        )}
      </div>
    </dl>
  );
};

const Row = ({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) => (
  <div className={`flex justify-between gap-4 ${className ?? ""}`}>
    <dt className="min-w-0 break-words">{label}</dt>
    <dd className="shrink-0">{children}</dd>
  </div>
);

export default Totals;
