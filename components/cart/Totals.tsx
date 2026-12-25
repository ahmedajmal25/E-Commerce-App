import Price from "@/components/store/Price";
import type { Cart, Order } from "@/lib/types";
import { useTranslations } from "next-intl";

interface Props {
  of: Pick<Cart | Order, "subtotal" | "discount" | "shipping" | "tax" | "tax_included" | "total">;
  discountCode?: string | null;
  /** For orders, which keep the currency they were placed in. */
  currency?: string;
  pickup?: boolean;
}

const Totals = ({ of, discountCode, currency, pickup }: Props) => {
  const t = useTranslations("shop.totals");
  const money = (amount: string) => <Price amount={amount} currency={currency} />;
  const hasTax = Number(of.tax) > 0;
  return (
    <dl className="space-y-2">
      <Row label={t("subtotal")}>{money(of.subtotal)}</Row>
      {Number(of.discount) > 0 && (
        <Row label={discountCode ? t("discountWith", { code: discountCode }) : t("discount")}>{money(`-${of.discount}`)}</Row>
      )}
      <Row label={pickup ? t("pickup") : t("delivery")}>{Number(of.shipping) ? money(of.shipping) : t("free")}</Row>
      {hasTax && !of.tax_included && <Row label={t("tax")}>{money(of.tax)}</Row>}
      <div className="border-t border-line pt-3">
        <Row label={t("total")} className="text-xl font-semibold">{money(of.total)}</Row>
        {hasTax && of.tax_included && (
          <Row label={t("includesTax")} className="mt-1 text-sm text-ink-soft">{money(of.tax)}</Row>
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
