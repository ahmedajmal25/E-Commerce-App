"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import Message, { Loading } from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import type { Cart } from "@/lib/types";
import Link from "next/link";

/** Shows its content once there's a cart with something in it. */
const CartGate = ({ children }: { children: (cart: Cart) => React.ReactNode }) => {
  const { cart, loadError, reload } = useStore();
  if (cart?.items.length) return children(cart);
  if (cart) {
    return (
      <Message title="Your cart is empty">
        <p className="text-lg">Anything you add will wait for you here.</p>
        <Link href="/products" className={buttonStyles()}>See all products</Link>
      </Message>
    );
  }
  if (loadError) {
    return (
      <Message title="We couldn't load your cart">
        <Button onClick={reload}>Try again</Button>
      </Message>
    );
  }
  return <Loading />;
};

export default CartGate;
