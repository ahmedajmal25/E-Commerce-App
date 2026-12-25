import Price from "@/components/store/Price";
import type { Cart, Order } from "@/lib/types";

interface Props {
  of: Pick<Cart | Order, "subtotal" | "discount" | "shipping" | "tax" | "tax_included" | "total">;
  discountCode?: string | null;
  /** For orders, which keep the currency they were placed in. */
  currency?: string;
}

const Totals = ({ of, discountCode, currency }: Props) => {
  const money = (amount: string) => <Price amount={amount} currency={currency} />;
  const hasTax = Number(of.tax) > 0;
  return (
    <dl className="space-y-2">
      <Row label="Subtotal">{money(of.subtotal)}</Row>
      {Number(of.discount) > 0 && (
        <Row label={discountCode ? `Discount (${discountCode})` : "Discount"}>{money(`-${of.discount}`)}</Row>
      )}
      <Row label="Delivery">{Number(of.shipping) ? money(of.shipping) : "Free"}</Row>
      {hasTax && !of.tax_included && <Row label="Tax">{money(of.tax)}</Row>}
      <div className="border-t border-line pt-3">
        <Row label="Total" className="text-xl font-semibold">{money(of.total)}</Row>
        {hasTax && of.tax_included && (
          <Row label="Includes tax of" className="mt-1 text-sm text-ink-soft">{money(of.tax)}</Row>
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
