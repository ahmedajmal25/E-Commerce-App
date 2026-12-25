import type { Product } from "@/lib/types";
import { useTranslations } from "next-intl";

/** Lists only know the stock of a group's first option; another may be available. */
export const isSoldOut = ({ stock, group }: Product) => stock === 0 && !group;

/** The one thing worth knowing about a product before opening it. */
const ProductLabel = ({ product }: { product: Product }) => {
  const t = useTranslations("shop");
  return isSoldOut(product) ? (
    <span className="block w-fit rounded-full border border-line bg-white px-3 py-1 text-sm leading-tight font-semibold text-ink">{t("common.soldOut")}</span>
  ) : product.compare_at_price ? (
    <span className="block w-fit rounded-full border border-brand-line bg-brand px-3 py-1 text-sm leading-tight font-semibold text-on-brand">{t("list.sale")}</span>
  ) : null;
};

export default ProductLabel;
