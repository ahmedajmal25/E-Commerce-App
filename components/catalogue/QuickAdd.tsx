"use client";

import Button from "@/components/form/Button";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Check, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** Adds one straight from the list. The cart stays closed, so the next one can follow. */
function useQuickAdd(product: Product) {
  const { shop, cart, addToCart } = useStore();
  const { busy, error, submit } = useSubmit();
  const inCart = cart?.items.find((item) => item.product.id === product.id)?.quantity ?? 0;
  return {
    possible: shop.payment_methods.length > 0 && product.stock > 0,
    inCart,
    disabled: busy || inCart >= product.stock,
    error,
    add: () => submit(() => addToCart(product.id, 1, true)),
  };
}

const QuickAdd = ({ product }: { product: Product }) => {
  const t = useTranslations("shop.list");
  const { possible, inCart, disabled, error, add } = useQuickAdd(product);
  if (!possible) return null;
  return (
    <>
      <Button
        look={inCart ? "main" : "plain"}
        disabled={disabled}
        onClick={add}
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

/** The same as a round button, to lay over a photo. Its place must be outside the card's link. */
export const CartButton = ({ product, className }: { product: Product; className?: string }) => {
  const t = useTranslations("shop.list");
  const { possible, inCart, disabled, error, add } = useQuickAdd(product);
  if (product.group) {
    return (
      <Link
        href={`/products/${product.slug}`}
        tabIndex={-1}
        aria-hidden
        className={cn("flex h-11 items-center rounded-full border border-edge bg-white px-4 text-sm font-semibold text-ink hover:bg-wash", className)}
      >
        {t("choose")}
      </Link>
    );
  }
  if (!possible) return null;
  const label = inCart ? t("addAnother", { count: inCart, name: product.name }) : t("addNamed", { name: product.name });
  return (
    <span className={cn("flex flex-col items-end gap-1.5", className)}>
      {error && <span role="alert" className="rounded-shop bg-white px-2 py-1 text-sm text-problem">{error}</span>}
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={disabled}
        onClick={add}
        className={cn(
          "relative grid size-11 lg:size-10 place-items-center rounded-full border transition-colors disabled:cursor-not-allowed",
          inCart
            ? "border-brand-edge bg-brand text-on-brand enabled:hover:bg-brand-hover"
            : "border-edge bg-white text-ink enabled:hover:border-brand-edge enabled:hover:bg-brand enabled:hover:text-on-brand"
        )}
      >
        {inCart >= product.stock ? <Check className="size-5" aria-hidden /> : <ShoppingBag className="size-5" aria-hidden />}
        {inCart > 0 && (
          <span aria-hidden className="absolute -top-1.5 -right-1 min-w-5 rounded-full border border-edge bg-white px-1 text-center text-xs leading-[1.125rem] font-semibold text-ink tabular-nums">
            {inCart}
          </span>
        )}
      </button>
    </span>
  );
};

export default QuickAdd;
