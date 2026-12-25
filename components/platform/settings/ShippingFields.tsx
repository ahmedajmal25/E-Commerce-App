import { currencySymbol } from "@/lib/platform/shop";
import { TextField } from "../ui/Field";

export interface ShippingValues {
  shipping_fee: string;
  free_shipping_over: string;
}

interface Props {
  currency: string;
  values: ShippingValues;
  onChange: (changes: Partial<ShippingValues>) => void;
  fields: Record<string, string>;
}

const ShippingFields = ({ currency, values, onChange, fields }: Props) => (
  <div className="grid gap-5 sm:grid-cols-2">
    <TextField
      label="Shipping per order"
      inputMode="decimal"
      prefix={currencySymbol(currency)}
      hint="0 means shipping is always free."
      value={values.shipping_fee}
      onChange={(shipping_fee) => onChange({ shipping_fee })}
      error={fields.shipping_fee}
    />
    <TextField
      label="Free shipping from"
      optional
      inputMode="decimal"
      prefix={currencySymbol(currency)}
      hint="Orders of this much or more ship free."
      value={values.free_shipping_over}
      onChange={(free_shipping_over) => onChange({ free_shipping_over })}
      error={fields.free_shipping_over}
    />
  </div>
);

export default ShippingFields;
