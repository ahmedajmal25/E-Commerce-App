import DeliveryCost from "@/components/store/DeliveryCost";
import { useTranslations } from "next-intl";
import type { ProductDetail, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  product: ProductDetail;
  shop: Shop;
  className?: string;
}

const ProductFacts = ({ product, shop, className }: Props) => {
  const t = useTranslations("shop.product");
  return (
  <dl className={cn("divide-y divide-line border-y border-line [&_dt]:font-semibold [&>div]:grid [&>div]:gap-x-6 [&>div]:py-3 sm:[&>div]:grid-cols-[9rem_1fr]", className)}>
    {product.sku && (
      <div>
        <dt>{t("code")}</dt>
        <dd className="break-all">{product.sku}</dd>
      </div>
    )}
    <div>
      <dt>{t("delivery")}</dt>
      <dd><DeliveryCost shop={shop} /></dd>
    </div>
    {shop.returns_policy && (
      <div>
        <dt>{t("returns")}</dt>
        <dd className="max-w-prose whitespace-pre-line">{shop.returns_policy}</dd>
      </div>
    )}
  </dl>
  );
};

export default ProductFacts;
