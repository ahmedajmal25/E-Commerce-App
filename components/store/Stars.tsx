import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

const Stars = ({ rating, className }: { rating: number; className?: string }) => (
  <span className={cn("inline-flex gap-0.5", className)} role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={cn("size-[1em]", star <= Math.round(rating) ? "fill-current" : "text-edge")}
      />
    ))}
  </span>
);

export default Stars;
