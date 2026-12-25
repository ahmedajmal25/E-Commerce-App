"use client";

import Button from "@/components/form/Button";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import type { Product } from "@/lib/types";
import { useTranslations } from "next-intl";

/** Adds one straight from the list. The cart stays closed, so the next one can follow. */
const QuickAdd = ({ product }: { product: Product }) => {
  const t = useTranslations("shop.list");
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
        className="w-full px-1 leading-tight max-sm:text-sm"
      >
        <span aria-hidden>{inCart ? t("inCart", { count: inCart }) : t("add")}</span>
        <span className="sr-only">
          {inCart ? t("addAnother", { count: inCart, name: product.name }) : t("addNamed", { name: product.name })}
        </span>
      </Button>
      {error && <span role="alert" className="mt-1 block text-sm text-problem">{error}</span>}
    </>
  );
};

export default QuickAdd;
