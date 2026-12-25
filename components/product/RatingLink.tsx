import { useRating } from "@/components/store/formats";
import Stars from "@/components/store/Stars";
import type { ProductDetail } from "@/lib/types";
import { useTranslations } from "next-intl";

const RatingLink = ({ rating: { average, count } }: { rating: ProductDetail["rating"] }) => {
  const t = useTranslations("shop.reviews");
  const formatRating = useRating();
  return (
    count > 0 && (
      <a href="#reviews" className="flex w-fit items-center gap-2 hover:underline">
        <Stars rating={average} className="text-brand-text" />
        {t("summary", { count, rating: formatRating(average) })}
      </a>
    )
  );
};

export default RatingLink;
