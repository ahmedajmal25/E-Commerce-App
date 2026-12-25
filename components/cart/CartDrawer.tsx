"use client";

import { buttonStyles } from "@/components/form/buttonStyles";
import Price from "@/components/store/Price";
import { useStore } from "@/components/store/StoreProvider";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import CartItem from "./CartItem";
import CheckoutLink from "./CheckoutLink";
import FreeShipping from "./FreeShipping";
import { useCartProblems } from "./heldOrder";

const CartDrawer = () => {
  const t = useTranslations("shop");
  const { cart, cartOpen, setCartOpen } = useStore();
  const problemWith = useCartProblems();
  const close = () => setCartOpen(false);
  if (!cart) return null;

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent closeLabel={t("common.close")} className="w-full gap-0 text-ink sm:max-w-md">
        <SheetTitle className="sign p-5 pr-14 text-2xl text-ink">{t("cart.title")}</SheetTitle>
        <SheetDescription className="sr-only">{t("cart.soFar")}</SheetDescription>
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
                {t("totals.subtotal")} <Price amount={cart.subtotal} />
              </p>
              <CheckoutLink hasProblems={cart.items.some(problemWith)} onNavigate={close} />
              <Link href="/cart" onClick={close} className={cn(buttonStyles({ look: "plain" }), "w-full")}>
                {t("cart.view")}
              </Link>
            </div>
          </>
        ) : (
          <p className="border-t border-line p-5">{t("cart.empty")}</p>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CartDrawer;
