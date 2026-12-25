import type { PaymentMethod } from "@/lib/types";
import { useTranslations } from "next-intl";

interface Props {
  methods: PaymentMethod[];
  value: PaymentMethod;
  pickup: boolean;
  onChange: (method: PaymentMethod) => void;
}

const PaymentChoice = ({ methods, value, pickup, onChange }: Props) => {
  const t = useTranslations("shop.checkout");
  const words = {
    card: { name: t("card"), text: t("cardText") },
    delivery: pickup
      ? { name: t("atPickup"), text: t("atPickupText") }
      : { name: t("onDelivery"), text: t("onDeliveryText") },
  };
  return (
    <fieldset>
      <legend className="mb-4 text-xl font-semibold tracking-tight">{t("payment")}</legend>
      <div className="divide-y divide-line overflow-hidden rounded-card border border-edge">
        {methods.map((method) => (
          <label key={method} className="flex gap-3 p-4 has-checked:bg-brand-soft">
            <input
              type="radio"
              name="payment_method"
              value={method}
              checked={value === method}
              onChange={() => onChange(method)}
              className="mt-0.5 size-5 shrink-0 accent-ink"
            />
            <span>
              <span className="block font-medium">{words[method].name}</span>
              <span className="block text-ink-soft">{words[method].text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export default PaymentChoice;
