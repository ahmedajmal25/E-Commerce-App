import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

const Stars = ({ rating }: { rating: number }) => (
  <div className="flex gap-1" role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star key={star} className={cn("size-5", star <= Math.round(rating) && "fill-black")} />
    ))}
  </div>
);

export default Stars;
