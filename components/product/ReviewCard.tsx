import DateText from "@/components/store/DateText";
import Stars from "@/components/store/Stars";
import { useStore } from "@/components/store/StoreProvider";
import type { Review } from "@/lib/types";
import { BadgeCheck } from "lucide-react";
import { useTranslations } from "next-intl";

/** `children` are the actions for the shopper's own review. */
const ReviewCard = ({ review, children }: { review: Review; children?: React.ReactNode }) => {
  const t = useTranslations("shop.reviews");
  const { shop } = useStore();
  return (
    <article className="border-b border-line py-6 first:pt-0 last:border-0">
      <Stars rating={review.rating} className="text-brand-text" />
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-semibold break-words">{review.author}</span>
        {review.is_verified && (
          <span className="flex items-center gap-1">
            <BadgeCheck className="size-4 text-brand-edge" aria-hidden /> {t("boughtHere")}
          </span>
        )}
        <span className="text-ink-soft">
          <DateText date={review.created_at} />
          {review.edited_at && `, ${t("edited")}`}
        </span>
      </p>
      <p className="mt-2 max-w-prose break-words whitespace-pre-line">{review.content}</p>
      {review.reply && (
        <div className="mt-4 max-w-prose rounded-card bg-tile p-5">
          <p className="font-semibold">{t("replyFrom", { shop: shop.name })}</p>
          <p className="mt-1 break-words whitespace-pre-line">{review.reply}</p>
        </div>
      )}
      {children}
    </article>
  );
};

export default ReviewCard;
