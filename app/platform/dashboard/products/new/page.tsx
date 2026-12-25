import { getTranslations } from "next-intl/server";
import NewProductPage from "@/components/platform/products/NewProductPage";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("platform");
  return { title: t("products.addTitle") };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  const { option_of } = await searchParams;
  const optionOf = typeof option_of === "string" && /^\d+$/.test(option_of) ? option_of : undefined;
  return <NewProductPage key={optionOf} optionOf={optionOf} />;
}
