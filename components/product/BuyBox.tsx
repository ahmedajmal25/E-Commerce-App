"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import QuantityPicker from "@/components/store/QuantityPicker";
import { useStore } from "@/components/store/StoreProvider";
import type { ProductDetail } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import SaveButton from "./SaveButton";
import ShareButton from "./ShareButton";
import StockAlertForm from "./StockAlertForm";

const LOW_STOCK = 5;

const BuyBox = ({ product }: { product: ProductDetail }) => {
  const t = useTranslations("shop");
  const { shop, cart } = useStore();
  const inCart = cart?.items.find((item) => item.product.id === product.id)?.quantity ?? 0;
  const { stock } = product;

  return (
    <div className="space-y-4">
      {stock > 0 && (
        <p className={cn("flex items-center gap-2 font-medium", stock <= LOW_STOCK && "font-semibold")}>
          <span aria-hidden className={cn("size-2.5 rounded-full", stock <= LOW_STOCK ? "bg-[#d97706]" : "bg-[#15803d]")} />
          {stock <= LOW_STOCK ? t("product.onlyLeft", { count: stock }) : t("list.inStock")}
        </p>
      )}
      {stock === 0 ? (
        <StockAlertForm slug={product.slug} />
      ) : !shop.payment_methods.length ? (
        <>
          <Button disabled className="min-h-12 w-full text-lg">{t("product.addToCart")}</Button>
          <p>
            {shop.is_published ? t("product.noOrders") : t("product.publishFirst")}
          </p>
        </>
      ) : inCart >= stock ? (
        <p>
          {t.rich("product.allInCart", { count: stock, cart: (chunks) => <Link href="/cart" className="link">{chunks}</Link> })}
        </p>
      ) : (
        <AddToCart product={product} max={stock - inCart} />
      )}
      <div className="flex flex-wrap gap-x-6">
        <SaveButton product={product} />
        <ShareButton name={product.name} />
      </div>
    </div>
  );
};

const AddToCart = ({ product, max }: { product: ProductDetail; max: number }) => {
  const t = useTranslations("shop");
  const { addToCart } = useStore();
  const { busy, error, submit } = useSubmit();
  const [wanted, setWanted] = useState(1);
  const quantity = Math.min(wanted, max);

  const add = async () => {
    if (await submit(() => addToCart(product.id, quantity))) setWanted(1);
  };

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <QuantityPicker value={quantity} max={max} name={product.name} disabled={busy} onChange={setWanted} />
        <Button onClick={add} disabled={busy} className="min-h-12 grow basis-48 text-lg">
          {busy ? t("product.adding") : t("product.addToCart")}
        </Button>
      </div>
      <FormError>{error}</FormError>
    </>
  );
};

export default BuyBox;
