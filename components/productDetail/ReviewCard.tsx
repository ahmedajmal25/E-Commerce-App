import Stars from "@/components/store/Stars";
import type { Review } from "@/lib/types";
import { PenIcon, TrashIcon } from "lucide-react";
import React from "react";

interface Props {
  review: Review;
  onEdit: () => void;
  onDelete: () => void;
}

const ReviewCard = ({ review, onEdit, onDelete }: Props) => {
  return (
    <article className="w-full bg-white shadow-lg px-6 py-6 rounded-lg flex flex-col gap-4 mb-6">
      <div className="flex gap-4 items-start">
        <span className="size-[50px] shrink-0 rounded-full bg-gray-200 flex-center font-semibold uppercase" aria-hidden>
          {review.author[0]}
        </span>

        <div className="flex flex-col flex-1 min-w-0 gap-2">
          <p className="font-semibold text-lg text-gray-800">{review.author}</p>
          <Stars rating={review.rating} />
          <p className="text-gray-600 text-sm leading-6 mt-2 whitespace-pre-line break-words">
            {review.content}
          </p>
        </div>

        <div className="flex flex-col items-end gap-3">
          <small className="text-gray-500">
            {new Date(review.created_at).toLocaleDateString("en-US", { dateStyle: "medium" })}
            {review.edited_at && " (edited)"}
          </small>
          {review.is_mine && (
            <span className="flex gap-4">
              <button onClick={onDelete} aria-label="Delete review" className="bg-gray-200 p-2 rounded-md cursor-pointer transition-all hover:bg-gray-300">
                <TrashIcon className="size-5 text-gray-600" />
              </button>
              <button onClick={onEdit} aria-label="Edit review" className="bg-gray-200 p-2 rounded-md cursor-pointer transition-all hover:bg-gray-300">
                <PenIcon className="size-5 text-gray-600" />
              </button>
            </span>
          )}
        </div>
      </div>
    </article>
  );
};

export default ReviewCard;
