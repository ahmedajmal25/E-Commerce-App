import { buttonStyles } from "@/components/form/buttonStyles";
import CategoryLinks from "@/components/shell/CategoryLinks";
import { getCategories, getProducts, getShop } from "@/lib/api";
import type { Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import Filters from "./Filters";
import { DEFAULT_SORT, listingHref, PAGE_SIZES, type Listing } from "./listing";
import Pagination from "./Pagination";
import ProductList from "./ProductList";

interface Props {
  title: string;
  listing: Listing;
  /** On the home page, which has its own heading above it. */
  below?: boolean;
}

/** Shared by the "all products", search and category pages, and a catalogue's home. */
const ProductBrowser = async ({ title, listing, below }: Props) => {
  const [{ theme }, t] = await Promise.all([getShop(), getTranslations("shop")]);
  const pageSize = PAGE_SIZES[theme];
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts({ ...listing, sort: listing.sort || DEFAULT_SORT[theme], page_size: pageSize }),
  ]);
  const Title = below ? "h2" : "h1";
  const centred = theme === "showcase";
  const list = (
    <div className="min-w-0">
      <div className={cn("mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 lg:mb-7", centred && "lg:mb-10")}>
        <Title className={cn("sign wrap-anywhere", TITLES[theme])}>{title}</Title>
        <p role="status" className="text-ink-soft">{t("list.count", { count: products.count })}</p>
      </div>
      <Filters listing={listing} categories={categories} />
      {products.count ? (
        <ProductList products={products.results} eager={4} className={centred ? "mt-10" : "mt-6"} />
      ) : (
        <NothingFound listing={listing} />
      )}
      <Pagination listing={listing} count={products.count} pageSize={pageSize} />
    </div>
  );
  if (theme !== "catalogue" || categories.length < 2) {
    return <div className={cn("container-shop pt-8 lg:pt-10", centred && "lg:pt-16")}>{list}</div>;
  }
  return (
    <div className="container-shop grid grid-cols-[minmax(0,1fr)] gap-x-12 pt-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:pt-10">
      <nav aria-label={t("shell.categories")} className="self-start max-lg:hidden lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        <CategoryLinks
          categories={categories}
          className="space-y-0.5"
          linkClassName="rounded-shop px-3 py-2.5 leading-snug text-ink-soft no-underline hover:bg-wash hover:text-ink hover:no-underline aria-[current]:bg-brand-soft aria-[current]:font-semibold aria-[current]:text-ink aria-[current]:no-underline"
        />
      </nav>
      {list}
    </div>
  );
};

const TITLES: Record<Theme, string> = {
  catalogue: "text-2xl sm:text-3xl",
  shelf: "text-3xl sm:text-5xl",
  showcase: "text-4xl sm:text-7xl",
};

/** Offers the smallest step that could bring products back. */
const NothingFound = ({ listing }: { listing: Listing }) => {
  const t = useTranslations("shop");
  const { query, category, in_stock, on_sale } = listing;
  const [text, href, label] =
    in_stock || on_sale
      ? [
          t("list.noFilterMatch"),
          listingHref({ ...listing, in_stock: false, on_sale: false, page: 1 }),
          t("list.clearFilters"),
        ]
      : query && category
        ? [t("list.noMatchHere", { query }), listingHref({ query }), t("list.searchEverywhere")]
        : query
          ? [
              t("list.noMatch", { query }),
              listingHref({}),
              t("common.seeAllProducts"),
            ]
          : [t("list.empty"), "/", t("states.homePage")];
  return (
    <div className="flex flex-col items-start gap-5 py-14">
      <p className="max-w-prose text-lg">{text}</p>
      <Link href={href} className={buttonStyles()}>{label}</Link>
    </div>
  );
};

export default ProductBrowser;
