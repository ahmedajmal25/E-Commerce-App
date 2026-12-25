"use client";

import { useTranslations } from "next-intl";
import { useStore } from "@/components/store/StoreProvider";
import { useCountryName } from "@/components/store/formats";
import { DeliveryEstimate } from "@/components/store/DeliveryCost";
import CartGate from "./CartGate";
import CartItem from "./CartItem";
import CheckoutLink from "./CheckoutLink";
import DiscountCode from "./DiscountCode";
import FreeShipping from "./FreeShipping";
import { useCartProblems } from "./heldOrder";
import Totals from "./Totals";

const CartContents = () => {
  const t = useTranslations("shop");
  const { shop } = useStore();
  const countryName = useCountryName();
  const problemWith = useCartProblems();
  return (
    <CartGate>
      {(cart) => (
        <div className="container-shop pt-8 lg:pt-12">
          <h1 className="sign mb-6 text-3xl sm:text-5xl lg:mb-8">{t("cart.title")}</h1>
          <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1fr_26rem]">
            <ul className="border-t border-line">
              {cart.items.map((item) => (
                <CartItem key={item.id} item={item} problem={problemWith(item)} />
              ))}
            </ul>
            <div className="space-y-6 rounded-card bg-tile p-5 sm:p-7 lg:sticky lg:top-24">
              <FreeShipping cart={cart} />
              <DiscountCode key={cart.discount_code} cart={cart} />
              <Totals of={cart} discountCode={cart.discount_code} />
              <p className="text-sm text-ink-soft">
                {shop.ships_to.length > 1 && <span className="block">{t("cart.atHome", { country: countryName(shop.ships_to[0]) })}</span>}
                <DeliveryEstimate shop={shop} />
              </p>
              <CheckoutLink hasProblems={cart.items.some(problemWith)} />
            </div>
          </div>
        </div>
      )}
    </CartGate>
  );
};

export default CartContents;
