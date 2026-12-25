import { useMoney } from "@/components/store/formats";
import type { Cart } from "@/lib/types";
import { useTranslations } from "next-intl";

/** How far this cart is from free delivery, if the shop offers it. */
const FreeShipping = ({ cart }: { cart: Cart }) => {
  const t = useTranslations("shop.cart");
  const money = useMoney();
  if (cart.to_free_shipping === null) return null;
  const missing = Number(cart.to_free_shipping);
  const spent = Number(cart.subtotal) - Number(cart.discount);
  return (
    <div className="space-y-2">
      <p>
        {missing
          ? t.rich("spendMore", { price: money(cart.to_free_shipping), b: (chunks) => <strong>{chunks}</strong> })
          : t("freeReached")}
      </p>
      <span className="block h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden>
        <span
          className="block h-full rounded-full bg-brand-edge transition-[width] duration-500"
          style={{ width: `${(spent / (spent + missing)) * 100}%` }}
        />
      </span>
    </div>
  );
};

export default FreeShipping;
