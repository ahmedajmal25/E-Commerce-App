import { useRating } from "@/components/store/formats";
import type { Product } from "@/lib/types";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";

/** Small print below the price: options and rating. */
const ProductNotes = ({ product }: { product: Product }) => {
  const t = useTranslations("shop");
  const formatRating = useRating();
  const rating = product.rating === null ? "" : formatRating(product.rating);
  return (
    <>
      {product.group && <span className="mt-0.5 block text-sm text-ink-soft">{t("common.severalOptions")}</span>}
      {rating && (
        <span className="mt-0.5 flex items-center gap-1 text-sm text-ink-soft">
          <Star className="size-3.5 fill-current text-brand-text" aria-hidden />
          <span aria-hidden>{rating}</span>
          <span className="sr-only">{t("list.rated", { rating })}</span>
        </span>
      )}
    </>
  );
};

export default ProductNotes;
