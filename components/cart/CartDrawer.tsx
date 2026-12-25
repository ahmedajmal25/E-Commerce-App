"use client";

import { buttonStyles } from "@/components/form/buttonStyles";
import Price from "@/components/store/Price";
import { useStore } from "@/components/store/StoreProvider";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import Link from "next/link";
import CartItem from "./CartItem";
import CheckoutLink from "./CheckoutLink";
import FreeShipping from "./FreeShipping";
import { useCartProblems } from "./heldOrder";

const CartDrawer = () => {
  const { cart, cartOpen, setCartOpen } = useStore();
  const problemWith = useCartProblems();
  const close = () => setCartOpen(false);
  if (!cart) return null;

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent className="w-full gap-0 text-ink sm:max-w-md">
        <SheetTitle className="sign p-5 pr-14 text-xl text-ink">Your cart</SheetTitle>
        <SheetDescription className="sr-only">What you&apos;ve added so far</SheetDescription>
        {cart.items.length ? (
          <>
            <ul className="flex-1 overflow-y-auto border-t border-line px-5">
              {cart.items.map((item) => (
                <CartItem key={item.id} item={item} problem={problemWith(item)} onNavigate={close} />
              ))}
            </ul>
            <div className="space-y-4 border-t border-line p-5">
              <FreeShipping cart={cart} />
              <p className="flex justify-between text-lg font-semibold">
                Subtotal <Price amount={cart.subtotal} />
              </p>
              <CheckoutLink hasProblems={cart.items.some(problemWith)} onNavigate={close} />
              <Link href="/cart" onClick={close} className={cn(buttonStyles({ look: "plain" }), "w-full")}>
                View cart
              </Link>
            </div>
          </>
        ) : (
          <p className="border-t border-line p-5">Your cart is empty.</p>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CartDrawer;
