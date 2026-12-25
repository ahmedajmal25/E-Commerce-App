import ReviewsPage from "@/components/platform/dashboard/ReviewsPage";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reviews" };

export default function Page() {
  return <ReviewsPage />;
}
