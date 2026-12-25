import { readListing, type SearchParams } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import { getCategories, getProducts } from "@/lib/api";
import type { Metadata } from "next";

interface Props {
  searchParams: Promise<SearchParams>;
}

function titleOf({ query, on_sale }: { query: string; on_sale: boolean }) {
  if (query) return `Results for “${query}”`;
  return on_sale ? "On sale" : "All products";
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const listing = readListing(await searchParams);
  return { title: titleOf(listing), robots: listing.query ? { index: false } : undefined };
}

const ProductsPage = async ({ searchParams }: Props) => {
  const listing = readListing(await searchParams);
  const [categories, products] = await Promise.all([getCategories(), getProducts({ ...listing })]);
  return <ProductBrowser title={titleOf(listing)} {...{ listing, categories, products }} />;
};

export default ProductsPage;
