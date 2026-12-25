import type { Product } from "@/lib/types";
import { useTranslations } from "next-intl";

/** Lists only know the stock of a group's first option; another may be available. */
export const isSoldOut = ({ stock, group }: Product) => stock === 0 && !group;

/** The one thing worth knowing about a product before opening it. */
const ProductLabel = ({ product }: { product: Product }) => {
  const t = useTranslations("shop");
  return isSoldOut(product) ? (
    <span className="inline-block rounded-[2px] border border-edge bg-white px-2 py-0.5 text-sm font-semibold text-ink">{t("common.soldOut")}</span>
  ) : product.compare_at_price ? (
    <span className="inline-block rounded-[2px] border border-brand-edge bg-brand px-2 py-0.5 text-sm font-semibold text-on-brand">{t("list.sale")}</span>
  ) : null;
};

export default ProductLabel;
