"use client";

import Button from "@/components/form/Button";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import type { Product } from "@/lib/types";

/** Adds one straight from the list. The cart stays closed, so the next one can follow. */
const QuickAdd = ({ product }: { product: Product }) => {
  const { shop, cart, addToCart } = useStore();
  const { busy, error, submit } = useSubmit();
  if (!shop.payment_methods.length || !product.stock) return null;

  const inCart = cart?.items.find((item) => item.product.id === product.id)?.quantity ?? 0;
  return (
    <>
      <Button
        look={inCart ? "main" : "plain"}
        disabled={busy || inCart >= product.stock}
        onClick={() => submit(() => addToCart(product.id, 1, true))}
        className="w-full px-2"
      >
        {inCart ? `${inCart} in cart` : "Add"}
        <span className="sr-only">{inCart ? ", add another " : " "}{product.name}</span>
      </Button>
      {error && <span role="alert" className="mt-1 block text-sm text-problem">{error}</span>}
    </>
  );
};

export default QuickAdd;
