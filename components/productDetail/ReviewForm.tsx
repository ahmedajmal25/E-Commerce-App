"use client";

import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/client";
import type { Review } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import React, { useState } from "react";
import Button from "../uiComponents/Button";

const LABELS = ["Poor", "Fair", "Good", "Very Good", "Excellent"];

interface Props {
  slug: string;
  /** Set when editing an existing review. */
  review?: Review;
  onSaved: () => Promise<void>;
}

const ReviewForm = ({ slug, review, onSaved }: Props) => {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [hovered, setHovered] = useState(0);
  const [content, setContent] = useState(review?.content ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const shown = hovered || rating;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rating) return setError("Choose a star rating first.");
    setBusy(true);
    setError("");
    try {
      await api(
        review ? `reviews/${review.id}` : `products/${slug}/reviews`,
        review ? "PATCH" : "POST",
        { rating, content }
      );
      await onSaved();
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="flex items-center justify-center gap-2" onPointerLeave={() => setHovered(0)}>
        {LABELS.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-label={`${index + 1} star${index ? "s" : ""}: ${label}`}
            aria-pressed={rating === index + 1}
            onPointerEnter={() => setHovered(index + 1)}
            onClick={() => setRating(index + 1)}
            className="cursor-pointer"
          >
            <Star className={cn("w-7 h-7 transition", index < shown && "fill-black")} />
          </button>
        ))}
      </div>
      <p className="text-center text-gray-600 text-sm">{LABELS[shown - 1] ?? "Review Score"}</p>

      <Textarea
        name="content"
        aria-label="Your review"
        className="border border-gray-300 rounded-lg p-3 w-full resize-none"
        placeholder="Write your review..."
        value={content}
        onChange={(event) => setContent(event.target.value)}
        maxLength={2000}
        required
      />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <Button
        disabled={busy}
        className="bg-black text-white w-full py-2 rounded-lg hover:bg-gray-900 transition cursor-pointer disabled:opacity-50"
      >
        {review ? "Save Review" : "Add Review"}
      </Button>
    </form>
  );
};

export default ReviewForm;
