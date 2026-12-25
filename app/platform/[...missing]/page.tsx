import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("titles.missing") };
}

// Any address without a page of its own gets the platform's "not found".
export default function MissingPage() {
  notFound();
}
