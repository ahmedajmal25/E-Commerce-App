"use client";

import Button from "@/components/form/Button";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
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
        disabled={disabled}
        onClick={add}
        className={cn(
          "w-full px-2",
          inCart
            ? "border-ink bg-ink text-white enabled:hover:bg-ink"
            : "border-transparent bg-brand-soft text-brand-text enabled:hover:bg-brand enabled:hover:text-on-brand"
        )}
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
        className={cn("flex h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-wash", className)}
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
          "grid size-11 place-items-center rounded-full border font-semibold tabular-nums shadow-[0_2px_8px_rgb(0_0_0/0.18)] transition-colors disabled:cursor-not-allowed",
          inCart ? "border-ink bg-ink text-white" : "border-brand-line bg-brand text-on-brand enabled:hover:bg-brand-hover"
        )}
      >
        {inCart ? <span key={inCart} className="bump">{inCart}</span> : <Plus className="size-5" aria-hidden />}
      </button>
    </span>
  );
};

export default QuickAdd;
