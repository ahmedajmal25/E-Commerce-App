import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRating } from "./formats";

const Stars = ({ rating, className }: { rating: number; className?: string }) => {
  const t = useTranslations("shop.common");
  const formatRating = useRating();
  return (
    <span className={cn("inline-flex gap-0.5", className)} role="img" aria-label={t("stars", { rating: formatRating(rating) })}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn("size-[1em]", star <= Math.round(rating) ? "fill-current" : "text-edge")}
        />
      ))}
    </span>
  );
};

export default Stars;
