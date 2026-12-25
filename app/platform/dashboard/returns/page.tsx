import ReturnsPage from "@/components/platform/dashboard/ReturnsPage";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav.items"))("returns") };
}

export default function Page() {
  return <ReturnsPage />;
}
