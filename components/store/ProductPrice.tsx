"use client";

import type { Product } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useMoney } from "./formats";
import Price from "./Price";

/** The price, with the old one next to it during a sale. */
const ProductPrice = ({ product }: { product: Pick<Product, "price" | "compare_at_price"> & Partial<Pick<Product, "unit_price">> }) => {
  const t = useTranslations("shop.list");
  const price = product.compare_at_price ? (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className="font-semibold text-brand-text">
        <span className="sr-only">{t("now")} </span>
        <Price amount={product.price} />
      </span>
      <s className="text-[0.88em] text-ink-soft">
        <span className="sr-only">{t("was")} </span>
        <Price amount={product.compare_at_price} />
      </s>
    </span>
  ) : (
    <span className="font-semibold"><Price amount={product.price} /></span>
  );
  return (
    <>
      {price}
      <UnitPrice of={product.unit_price} />
    </>
  );
};

/** The price per kilogram, litre or metre, under the price. */
export const UnitPrice = ({ of }: { of?: Product["unit_price"] }) => {
  const t = useTranslations("aftersales.price");
  const money = useMoney();
  if (!of) return null;
  return <span className="block font-body text-sm font-normal text-ink-soft">{t("per", { price: money(of.price), unit: of.per })}</span>;
};

export default ProductPrice;
