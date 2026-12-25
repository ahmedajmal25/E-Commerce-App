import { listingHref, readListing, type SearchParams } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import { getCategories } from "@/lib/api";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}

async function findCategory(slug: string) {
  return (await getCategories()).find((category) => category.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, slug } = await findCategory((await params).slug);
  return { title: name, alternates: { canonical: listingHref({ category: slug }) } };
}

const CategoryPage = async ({ params, searchParams }: Props) => {
  const category = await findCategory((await params).slug);
  const listing = readListing(await searchParams, category.slug);
  const t = await getTranslations("shop.list");
  const title = listing.query ? t("resultsIn", { query: listing.query, category: category.name }) : category.name;
  return <ProductBrowser title={title} listing={listing} />;
};

export default CategoryPage;
