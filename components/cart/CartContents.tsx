"use client";

import Message from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import Link from "next/link";
import CartItem from "./CartItem";
import CartSummary from "./CartSummary";

const CartContents = () => {
  const { cart, loadError, reload } = useStore();

  if (!cart && loadError) {
    return (
      <Message title="We couldn't load your cart.">
        <button className="default-btn" onClick={reload}>Try again</button>
      </Message>
    );
  }
  if (!cart) return <Message title="Loading…" />;
  if (!cart.items.length) {
    return (
      <Message title="Your cart is empty.">
        <Link href="/products" className="default-btn">Browse products</Link>
      </Message>
    );
  }

  const allAvailable = cart.items.every((item) => item.available);
  return (
    <div className="main-max-width padding-x mx-auto py-9">
      <h1 className="font-semibold text-2xl text-gray-800 mb-6">Cart</h1>

      <div className="flex flex-wrap items-start gap-6 lg:gap-8 justify-between w-full">
        <div className="w-[600px] max-lg:w-full border border-gray-200 shadow-sm rounded-lg bg-white lg:flex-1 px-6 py-4">
          {cart.items.map((item) => (
            <CartItem key={item.id} item={item} />
          ))}
        </div>

        <CartSummary cart={cart}>
          {allAvailable ? (
            <Link href="/checkout" className="checkout-btn block text-center">
              Proceed to Checkout
            </Link>
          ) : (
            <p className="mt-5 text-sm text-red-600">
              Change or remove the unavailable items to check out.
            </p>
          )}
        </CartSummary>
      </div>
    </div>
  );
};

export default CartContents;
