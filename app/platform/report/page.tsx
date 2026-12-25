import ReportForm from "@/components/operations/ReportForm";
import LanguagePicker from "@/components/platform/LanguagePicker";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

type Props = { searchParams: Promise<{ shop?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = await getTranslations("operations.report");
  const shop = String((await searchParams).shop ?? "");
  return { title: t("title", { shop }), robots: { index: false } };
}

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

export default async function Page({ searchParams }: Props) {
  const slug = String((await searchParams).shop ?? "");
  const response = await fetch(`${API_URL}/api/report?shop=${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The API answered ${response.status} for report`);
  const shop: { name: string; slug: string; url: string } = await response.json();
  const t = await getTranslations("operations.report");
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="display text-5xl [overflow-wrap:anywhere]">{t("title", { shop: shop.name })}</h1>
      <p className="mb-6 mt-3">{t("intro")}</p>
      <ReportForm shop={shop} />
      <div className="mt-8"><LanguagePicker /></div>
    </main>
  );
}
