import { listingHref, readListing, type SearchParams } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import { getCategories, getProducts } from "@/lib/api";
import type { Metadata } from "next";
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
  const [categories, products] = await Promise.all([getCategories(), getProducts({ ...listing })]);
  return (
    <ProductBrowser
      title={listing.query ? `“${listing.query}” in ${category.name}` : category.name}
      {...{ listing, categories, products }}
    />
  );
};

export default CategoryPage;
