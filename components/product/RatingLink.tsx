import Stars from "@/components/store/Stars";
import type { ProductDetail } from "@/lib/types";

const RatingLink = ({ rating: { average, count } }: { rating: ProductDetail["rating"] }) =>
  count > 0 && (
    <a href="#reviews" className="flex w-fit items-center gap-2 hover:underline">
      <Stars rating={average} />
      {average.toFixed(1)} from {count} {count === 1 ? "review" : "reviews"}
    </a>
  );

export default RatingLink;
