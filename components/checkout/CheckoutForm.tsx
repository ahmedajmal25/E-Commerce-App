"use client";

import CartGate from "@/components/cart/CartGate";
import DiscountCode from "@/components/cart/DiscountCode";
import { rememberHeldOrder, useCartProblems } from "@/components/cart/heldOrder";
import Totals from "@/components/cart/Totals";
import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import Message, { Loading } from "@/components/store/Message";
import Price from "@/components/store/Price";
import { useStore } from "@/components/store/StoreProvider";
import { api, ApiError } from "@/lib/client";
import type { Cart, PaymentMethod } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import AddressFields from "./AddressFields";
import PaymentChoice from "./PaymentChoice";

const FORM = "checkout";

const CheckoutForm = () => {
  const { shop, user, loadError } = useStore();
  if (!shop.payment_methods.length) {
    return (
      <Message title="Checkout is closed right now">
        <p className="max-w-prose text-lg">
          {shop.is_published
            ? `${shop.name} isn't taking orders at the moment. We'll keep your cart for you.`
            : "Shoppers can check out once you publish your shop."}
        </p>
        <Link href="/products" className={buttonStyles()}>See all products</Link>
      </Message>
    );
  }
  // The form fills in the shopper's details, so it has to know who they are first.
  if (user === undefined && !loadError) return <Loading />;
  return <CartGate>{(cart) => <Checkout cart={cart} />}</CartGate>;
};

const Checkout = ({ cart }: { cart: Cart }) => {
  const { shop, user, reload } = useStore();
  const { busy, error, fields, submit } = useSubmit();
  const problemWith = useCartProblems();
  const [method, setMethod] = useState<PaymentMethod>(shop.payment_methods[0]);
  const [leaving, setLeaving] = useState(false);
  const hasProblems = cart.items.some(problemWith);

  // The browser may bring this page back exactly as it was left.
  useEffect(() => {
    const wake = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setLeaving(false);
      reload();
    };
    window.addEventListener("pageshow", wake);
    return () => window.removeEventListener("pageshow", wake);
  }, [reload]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    submit(async () => {
      try {
        const order = await api<{ number: string; url: string }>("checkout", "POST", {
          ...details,
          expected_total: cart.total,
        });
        if (method === "card") rememberHeldOrder(order.number);
        setLeaving(true);
        window.location.assign(order.url);
      } catch (error) {
        // Without a field to blame, it's the cart: a new price, or less stock.
        if (error instanceof ApiError && error.status === 400 && !Object.keys(error.fields).length) {
          await reload();
        }
        throw error;
      }
    });
  };

  return (
    <div className="container-shop py-10">
      <h1 className="sign mb-2 text-3xl sm:text-4xl">Checkout</h1>
      <p className="mb-8">
        {user ? (
          <>Signed in as <span className="break-all">{user.email}</span></>
        ) : (
          <>
            You don&apos;t need an account. If you have one,{" "}
            <Link href="/login?next=/checkout" className="link">sign in</Link> to keep this order in it.
          </>
        )}
      </p>
      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1fr_24rem]">
        <form id={FORM} method="post" onSubmit={handleSubmit} className="space-y-10">
          <AddressFields user={user ?? null} errors={fields} />
          <PaymentChoice methods={shop.payment_methods} value={method} onChange={setMethod} />
        </form>

        <aside aria-label="Your order" className="space-y-6 rounded-[4px] bg-wash p-5 sm:p-6">
          <ul className="space-y-3">
            {cart.items.map((item) => (
              <li key={item.id}>
                <div className="flex justify-between gap-4">
                  <span className="min-w-0 break-words">
                    {item.quantity} × {item.product.name}
                    {item.product.option && `, ${item.product.option}`}
                  </span>
                  <span className="shrink-0"><Price amount={item.subtotal} /></span>
                </div>
                {problemWith(item) && <p className="font-medium text-problem">{problemWith(item)}</p>}
              </li>
            ))}
          </ul>
          <Link href="/cart" className="link inline-block">Change your cart</Link>
          <DiscountCode key={cart.discount_code} cart={cart} />
          <Totals of={cart} discountCode={cart.discount_code} />
          <FormError>{error}</FormError>
          <Button form={FORM} disabled={busy || leaving || hasProblems} className="w-full text-lg">
            {busy || leaving ? "One moment…" : method === "card" ? "Continue to payment" : "Place order"}
          </Button>
        </aside>
      </div>
    </div>
  );
};

export default CheckoutForm;
