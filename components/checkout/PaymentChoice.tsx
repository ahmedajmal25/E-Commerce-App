import type { PaymentMethod } from "@/lib/types";

const METHODS: Record<PaymentMethod, { name: string; text: string }> = {
  card: { name: "Pay by card", text: "You enter your card details on a secure payment page next." },
  delivery: { name: "Pay on delivery", text: "You pay when your order arrives." },
};

interface Props {
  methods: PaymentMethod[];
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
}

const PaymentChoice = ({ methods, value, onChange }: Props) => (
  <fieldset>
    <legend className="mb-4 text-xl font-semibold">Payment</legend>
    <div className="divide-y divide-edge rounded-[4px] border border-edge">
      {methods.map((method) => (
        <label key={method} className="flex gap-3 p-4 has-checked:bg-wash">
          <input
            type="radio"
            name="payment_method"
            value={method}
            checked={value === method}
            onChange={() => onChange(method)}
            className="mt-0.5 size-5 shrink-0 accent-ink"
          />
          <span>
            <span className="block font-medium">{METHODS[method].name}</span>
            <span className="block text-ink-soft">{METHODS[method].text}</span>
          </span>
        </label>
      ))}
    </div>
  </fieldset>
);

export default PaymentChoice;
