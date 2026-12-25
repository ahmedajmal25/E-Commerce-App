"use client";

import CartGate from "./CartGate";
import CartItem from "./CartItem";
import CheckoutLink from "./CheckoutLink";
import DiscountCode from "./DiscountCode";
import FreeShipping from "./FreeShipping";
import { useCartProblems } from "./heldOrder";
import Totals from "./Totals";

const CartContents = () => {
  const problemWith = useCartProblems();
  return (
    <CartGate>
      {(cart) => (
        <div className="container-shop py-10">
          <h1 className="sign mb-6 text-3xl sm:text-4xl">Your cart</h1>
          <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1fr_24rem]">
            <ul className="border-t border-line">
              {cart.items.map((item) => (
                <CartItem key={item.id} item={item} problem={problemWith(item)} />
              ))}
            </ul>
            <div className="space-y-6 rounded-[4px] bg-wash p-5 sm:p-6">
              <FreeShipping cart={cart} />
              <DiscountCode key={cart.discount_code} cart={cart} />
              <Totals of={cart} discountCode={cart.discount_code} />
              <CheckoutLink hasProblems={cart.items.some(problemWith)} />
            </div>
          </div>
        </div>
      )}
    </CartGate>
  );
};

export default CartContents;
