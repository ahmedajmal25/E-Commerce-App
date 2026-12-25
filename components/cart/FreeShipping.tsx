import Price from "@/components/store/Price";
import type { Cart } from "@/lib/types";

/** How far this cart is from free delivery, if the shop offers it. */
const FreeShipping = ({ cart }: { cart: Cart }) => {
  if (cart.to_free_shipping === null) return null;
  const missing = Number(cart.to_free_shipping);
  const spent = Number(cart.subtotal) - Number(cart.discount);
  return (
    <div className="space-y-2">
      <p>
        {missing ? (
          <>Spend <strong><Price amount={cart.to_free_shipping} /></strong> more for free delivery</>
        ) : (
          "Your order gets free delivery"
        )}
      </p>
      <span className="block h-2 bg-tile" aria-hidden>
        <span
          className="block h-full bg-brand-edge transition-[width] duration-500"
          style={{ width: `${(spent / (spent + missing)) * 100}%` }}
        />
      </span>
    </div>
  );
};

export default FreeShipping;
