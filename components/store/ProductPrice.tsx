import type { Product } from "@/lib/types";
import { useTranslations } from "next-intl";
import Price from "./Price";

/** The price, with the old one next to it during a sale. */
const ProductPrice = ({ product }: { product: Pick<Product, "price" | "compare_at_price"> }) => {
  const t = useTranslations("shop.list");
  return product.compare_at_price ? (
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
};

export default ProductPrice;
