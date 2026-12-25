"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useRating } from "@/components/store/formats";
import Stars from "@/components/store/Stars";
import { useStore } from "@/components/store/StoreProvider";
import { api, errorMessage } from "@/lib/client";
import type { ProductDetail, Review } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ReviewCard from "./ReviewCard";
import ReviewForm from "./ReviewForm";

const AT_FIRST = 5;

const Reviews = ({ slug, rating }: { slug: string; rating: ProductDetail["rating"] }) => {
  const t = useTranslations("shop");
  const { user } = useStore();
  const router = useRouter();
  const [reviews, setReviews] = useState<Review[]>();
  const [loadError, setLoadError] = useState("");
  const [writing, setWriting] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const { busy, error, submit } = useSubmit();

  const load = useCallback(async () => {
    try {
      setReviews(await api<Review[]>(`products/${slug}/reviews`));
      setLoadError("");
    } catch (error) {
      setLoadError(errorMessage(error));
    }
  }, [slug]);

  // Load again after signing in or out, since that changes which one is "mine".
  useEffect(() => {
    load();
  }, [load, user?.id]);

  const handleChanged = async () => {
    setWriting(false);
    await load();
    router.refresh(); // The server works out the average.
  };

  const handleDelete = (review: Review) => {
    if (!window.confirm(t("reviews.confirmDelete"))) return;
    submit(async () => {
      await api(`reviews/${review.id}`, "DELETE");
      await handleChanged();
    });
  };

  const mine = reviews?.find((review) => review.is_mine);
  const visible = showAll ? reviews : reviews?.slice(0, AT_FIRST);

  return (
    <section id="reviews" className="container-shop mt-16 scroll-mt-24 lg:mt-24">
      {rating.count > 0 && <h2 className="sign mb-6 text-2xl sm:text-3xl lg:text-4xl">{t("reviews.title")}</h2>}
      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[20rem_1fr]">
        <div className={rating.count > 0 ? "space-y-5" : "flex flex-wrap items-baseline gap-x-3"}>
          {rating.count > 0 ? <Summary rating={rating} /> : <p>{t("reviews.none")}</p>}
          {user && reviews && !mine && !writing && (
            <button className="link min-h-11" onClick={() => setWriting(true)}>{t("reviews.write")}</button>
          )}
          {user === null && (
            <Link className="link inline-block py-2.5" href={`/login?next=/products/${slug}`}>
              {t("reviews.signInToWrite")}
            </Link>
          )}
        </div>

        <div className="min-w-0">
          {writing && (
            <ReviewForm slug={slug} review={mine} onSaved={handleChanged} onCancel={() => setWriting(false)} />
          )}
          <FormError>{loadError || error}</FormError>
          {visible?.map((review) => (
            <ReviewCard key={review.id} review={review}>
              {review.is_mine && !writing && (
                <div className="mt-3 flex gap-5">
                  <button className="link py-1" onClick={() => setWriting(true)}>{t("reviews.edit")}</button>
                  <button className="link py-1" onClick={() => handleDelete(review)} disabled={busy}>{t("reviews.delete")}</button>
                </div>
              )}
            </ReviewCard>
          ))}
          {reviews && !showAll && reviews.length > AT_FIRST && (
            <Button look="plain" className="mt-6" onClick={() => setShowAll(true)}>
              {t("reviews.showAll", { count: reviews.length })}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
};

const Summary = ({ rating }: { rating: ProductDetail["rating"] }) => {
  const t = useTranslations("shop.reviews");
  const formatRating = useRating();
  return (
    <>
      <p className="flex items-center gap-3">
        <span className="sign text-5xl tabular-nums">{formatRating(rating.average)}</span>
        <span>
          <Stars rating={rating.average} className="text-lg text-brand-text" />
          <span className="block">{t("count", { count: rating.count })}</span>
        </span>
      </p>
      <dl className="space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = rating.breakdown[star];
          return (
            <div key={star} className="flex items-center gap-3 tabular-nums">
              <dt className="w-20 shrink-0">{t("starCount", { count: star })}</dt>
              <dd className="flex flex-1 items-center gap-3">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-tile" aria-hidden>
                  <span className="block h-full rounded-full bg-brand-edge" style={{ width: `${(count / rating.count) * 100}%` }} />
                </span>
                <span className="w-8 text-right">{count}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </>
  );
};

export default Reviews;
