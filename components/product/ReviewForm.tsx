"use client";

import Button from "@/components/form/Button";
import { TextArea } from "@/components/form/Field";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { api } from "@/lib/client";
import type { Review } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useState } from "react";

const LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"];

interface Props {
  slug: string;
  /** Set when editing an existing review. */
  review?: Review;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

const ReviewForm = ({ slug, review, onSaved, onCancel }: Props) => {
  const { busy, error, fields, submit } = useSubmit();
  const [rating, setRating] = useState(review?.rating ?? 0);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = new FormData(event.currentTarget).get("content");
    submit(async () => {
      await api(
        review ? `reviews/${review.id}` : `products/${slug}/reviews`,
        review ? "PATCH" : "POST",
        { rating, content }
      );
      await onSaved();
    });
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="mb-8 max-w-prose space-y-5 rounded-[4px] bg-wash p-5">
      <fieldset>
        <legend className="font-medium">Your rating</legend>
        <div className="mt-1 -ml-1.5 flex items-center">
          {LABELS.map((label, index) => {
            const star = index + 1;
            return (
              <label key={label} className="p-1.5 has-focus-visible:outline-2 has-focus-visible:outline-ink">
                <input
                  type="radio"
                  name="rating"
                  value={star}
                  checked={rating === star}
                  onChange={() => setRating(star)}
                  required
                  className="sr-only"
                />
                <Star className={cn("size-8", star <= rating ? "fill-current" : "text-edge")} aria-hidden />
                <span className="sr-only">{star} {star === 1 ? "star" : "stars"}, {label}</span>
              </label>
            );
          })}
          <span className="ml-2" aria-hidden>{LABELS[rating - 1]}</span>
        </div>
        {fields.rating && <p className="text-problem">{fields.rating}</p>}
      </fieldset>
      <TextArea
        label="Your review"
        name="content"
        rows={5}
        defaultValue={review?.content}
        maxLength={2000}
        required
        error={fields.content}
      />
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy}>{busy ? "Saving…" : review ? "Save review" : "Post review"}</Button>
        <Button type="button" look="plain" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
};

export default ReviewForm;
