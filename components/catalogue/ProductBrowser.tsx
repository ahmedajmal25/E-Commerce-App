import { buttonStyles } from "@/components/form/buttonStyles";
import CategoryLinks from "@/components/shell/CategoryLinks";
import { getCategories, getProducts, getShop } from "@/lib/api";
import type { Theme } from "@/lib/types";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import Filters from "./Filters";
import { DEFAULT_SORT, listingHref, PAGE_SIZES, type Listing } from "./listing";
import Pagination from "./Pagination";
import ProductList from "./ProductList";

interface Props {
  title: string;
  /** What the shop says about itself, on its home page. */
  intro?: string;
  listing: Listing;
}

/** Shared by the "all products", search, category and plainest home pages. */
const ProductBrowser = async ({ title, intro, listing }: Props) => {
  const [{ theme }, t] = await Promise.all([getShop(), getTranslations("shop")]);
  const pageSize = PAGE_SIZES[theme];
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts({ ...listing, sort: listing.sort || DEFAULT_SORT[theme], page_size: pageSize }),
  ]);
  const count = t("list.count", { count: products.count });
  const filters = <Filters listing={listing} categories={categories} />;
  const found = (
    <>
      {products.count ? (
        <ProductList products={products.results} eager={4} className={SPACE_ABOVE[theme]} />
      ) : (
        <NothingFound listing={listing} />
      )}
      <Pagination listing={listing} count={products.count} pageSize={pageSize} />
    </>
  );

  if (theme === "catalogue") {
    return (
      <div className="container-shop grid grid-cols-[minmax(0,1fr)] gap-x-10 py-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-8">
        {categories.length > 1 ? (
          <nav aria-label={t("shell.categories")} className="max-lg:hidden">
            <CategoryLinks
              categories={categories}
              className="overflow-hidden rounded-shop border border-line bg-white"
              linkClassName="border-b border-line px-3 py-2.5 leading-snug aria-[current]:bg-pop-soft aria-[current]:font-semibold"
            />
          </nav>
        ) : null}
        <div className={categories.length > 1 ? "" : "lg:col-span-2"}>
          <div className="mb-4 flex flex-wrap items-baseline gap-x-4">
            <h1 className="sign text-2xl sm:text-3xl">{title}</h1>
            <p role="status" className="text-ink-soft">{count}</p>
          </div>
          {intro && <p className="mb-5 max-w-prose whitespace-pre-line">{intro}</p>}
          {filters}
          {found}
        </div>
      </div>
    );
  }
  if (theme === "showcase") {
    return (
      <div className="container-shop py-12 lg:py-20">
        <div className="mb-10 text-center lg:mb-14">
          <h1 className="sign text-4xl sm:text-6xl">{title}</h1>
          {intro && <p className="mx-auto mt-4 max-w-prose text-lg whitespace-pre-line">{intro}</p>}
          <p role="status" className="mt-2 text-ink-soft">{count}</p>
        </div>
        {filters}
        {found}
      </div>
    );
  }
  return (
    <>
      <div className="bg-pop-soft">
        <div className="container-shop flex flex-col gap-4 py-5 lg:py-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="sign text-2xl sm:text-3xl">{title}</h1>
            <p role="status" className="text-ink-soft">{count}</p>
          </div>
          {intro && <p className="max-w-prose whitespace-pre-line">{intro}</p>}
          {filters}
        </div>
      </div>
      <div className="container-shop pb-10">{found}</div>
    </>
  );
};

const SPACE_ABOVE: Record<Theme, string> = { catalogue: "mt-5", shelf: "mt-8", showcase: "mt-10 lg:mt-14" };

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
