import { readListing, type Listing, type SearchParams } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

interface Props {
  searchParams: Promise<SearchParams>;
}

async function titleOf({ query, on_sale }: Listing) {
  const t = await getTranslations("shop");
  if (query) return t("list.results", { query });
  return on_sale ? t("home.onSale") : t("common.allProducts");
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const listing = readListing(await searchParams);
  return { title: await titleOf(listing), robots: listing.query ? { index: false } : undefined };
}

const ProductsPage = async ({ searchParams }: Props) => {
  const listing = readListing(await searchParams);
  return <ProductBrowser title={await titleOf(listing)} listing={listing} />;
};

export default ProductsPage;
