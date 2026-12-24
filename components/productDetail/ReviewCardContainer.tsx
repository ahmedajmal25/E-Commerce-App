"use client";

import { useStore } from "@/components/store/StoreProvider";
import { api, errorMessage } from "@/lib/client";
import type { Review } from "@/lib/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import Button from "../uiComponents/Button";
import Modal from "../uiComponents/Modal";
import ReviewCard from "./ReviewCard";
import ReviewForm from "./ReviewForm";

const ReviewCardContainer = ({ slug }: { slug: string }) => {
  const { user } = useStore();
  const router = useRouter();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const mine = reviews.find((review) => review.is_mine);

  const load = useCallback(async () => {
    try {
      setReviews(await api<Review[]>(`products/${slug}/reviews`));
      setError("");
    } catch (error) {
      setError(errorMessage(error));
    }
  }, [slug]);

  // Load again after signing in or out, since that changes which one is "mine".
  useEffect(() => {
    if (user !== undefined) load();
  }, [load, user]);

  const handleChanged = async () => {
    setEditing(false);
    await load();
    router.refresh(); // Updates the average, which the server works out.
  };

  const handleDelete = async (review: Review) => {
    if (!window.confirm("Delete your review?")) return;
    try {
      await api(`reviews/${review.id}`, "DELETE");
      await handleChanged();
    } catch (error) {
      setError(errorMessage(error));
    }
  };

  return (
    <div className="main-max-width mx-auto padding-x">
      <div className="flex justify-center w-full mb-5">
        {user && !mine && (
          <Button className="default-btn my-6" onClick={() => setEditing(true)}>
            Add a review
          </Button>
        )}
        {user === null && (
          <Link className="default-btn my-6" href={`/login?next=/products/${slug}`}>
            Sign in to review
          </Link>
        )}
      </div>

      <Modal title="Rate and review this product" open={editing} onOpenChange={setEditing}>
        <ReviewForm slug={slug} review={mine} onSaved={handleChanged} />
      </Modal>

      {error && <p role="alert" className="text-red-600">{error}</p>}
      {reviews.length > 0 && <h3 className="my-4 font-semibold">Reviews ({reviews.length})</h3>}
      {reviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          onEdit={() => setEditing(true)}
          onDelete={() => handleDelete(review)}
        />
      ))}
    </div>
  );
};

export default ReviewCardContainer;
