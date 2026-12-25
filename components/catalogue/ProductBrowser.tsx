import { buttonStyles } from "@/components/form/buttonStyles";
import type { Category, Page, Product } from "@/lib/types";
import Link from "next/link";
import Filters from "./Filters";
import { listingHref, type Listing } from "./listing";
import Pagination from "./Pagination";
import ProductGrid from "./ProductGrid";

interface Props {
  title: string;
  listing: Listing;
  categories: Category[];
  products: Page<Product>;
}

/** Shared by the "all products", search and category pages. */
const ProductBrowser = ({ title, listing, categories, products }: Props) => (
  <div className="container-shop py-10">
    <h1 className="sign text-3xl sm:text-4xl">{title}</h1>
    <p role="status" className="mt-2 mb-6 text-ink-soft">
      {products.count === 1 ? "1 product" : `${products.count} products`}
    </p>
    <Filters listing={listing} categories={categories} />
    {products.count ? (
      <ProductGrid products={products.results} eager={4} className="mt-8" />
    ) : (
      <NothingFound listing={listing} />
    )}
    <Pagination listing={listing} count={products.count} />
  </div>
);

/** Offers the smallest step that could bring products back. */
const NothingFound = ({ listing }: { listing: Listing }) => {
  const { query, category, in_stock, on_sale } = listing;
  const [text, href, label] =
    in_stock || on_sale
      ? [
          "Nothing matches these filters.",
          listingHref({ ...listing, in_stock: false, on_sale: false, page: 1 }),
          "Clear the filters",
        ]
      : query && category
        ? [`Nothing in this category matches “${query}”.`, listingHref({ query }), "Search every category"]
        : query
          ? [
              `Nothing matches “${query}”. Check the spelling, or try a more general word.`,
              listingHref({}),
              "See all products",
            ]
          : ["There's nothing here yet. New products will show up on this page.", "/", "Go to the home page"];
  return (
    <div className="flex flex-col items-start gap-5 py-14">
      <p className="max-w-prose text-lg">{text}</p>
      <Link href={href} className={buttonStyles()}>{label}</Link>
    </div>
  );
};

export default ProductBrowser;
