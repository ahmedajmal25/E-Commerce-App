import { getTranslations } from "next-intl/server";
import ReviewsPage from "@/components/platform/dashboard/ReviewsPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("reviews.title") };
}

export default function Page() {
  return <ReviewsPage />;
}
