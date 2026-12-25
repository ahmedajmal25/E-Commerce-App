"use client";

import LinkProgress from "@/components/store/LinkProgress";
import { useStore } from "@/components/store/StoreProvider";
import type { Category, Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ShoppingBag, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";
import CategoryLinks from "./CategoryLinks";
import MobileMenu from "./MobileMenu";
import SearchForm from "./SearchForm";
import ShopName from "./ShopName";

interface Props {
  categories: Category[];
}

/** A counter in the shop's colour. The search box gets the space, and lists have the categories. */
const CatalogueHeader = ({ categories }: Props) => (
  <header className="sticky top-0 z-30 bg-brand text-on-brand [&_:focus-visible]:outline-current">
    <div className="container-shop flex flex-wrap items-center gap-x-1 gap-y-1 pb-3 lg:h-16 lg:flex-nowrap lg:gap-x-6 lg:pb-0">
      <MobileMenu categories={categories} />
      <HomeLink plate className="max-lg:flex-1 max-lg:basis-0 max-lg:py-2.5 lg:max-w-72" />
      <Search className="lg:mx-auto lg:max-w-2xl" />
      <AccountLink />
      <CartLink inverted />
    </div>
  </header>
);

/** The sign above the door in the shop's colour, with the departments on a darker board below it. */
const ShelfHeader = ({ categories }: Props) => (
  <header className="sticky top-0 z-30 bg-brand text-on-brand lg:static [&_:focus-visible]:outline-current">
    <div className="container-shop flex flex-wrap items-center gap-x-1 pb-3 lg:h-20 lg:flex-nowrap lg:gap-x-8 lg:pb-0">
      <MobileMenu categories={categories} />
      <HomeLink plate className="flex-1 basis-0 max-lg:py-3" />
      <Search className="lg:max-w-lg" />
      <AccountLink />
      <CartLink inverted />
    </div>
    <div className="bg-deep text-white">
      <CategoryBar
        categories={categories}
        className="flex flex-wrap gap-x-7"
        linkClassName="py-3 font-medium decoration-pop aria-[current]:text-pop"
      />
    </div>
  </header>
);

/** A name on a gallery wall: centred, large and with nothing around it. */
const ShowcaseHeader = ({ categories }: Props) => (
  <header className="bg-white">
    <div className="container-shop grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 pt-4 lg:pt-8">
      <div className="lg:max-w-60">
        <MobileMenu categories={categories} />
        <Search className="max-lg:hidden" plain />
      </div>
      <HomeLink large className="text-center" />
      <div className="flex justify-end">
        <AccountLink className="max-sm:hidden" />
        <CartLink />
      </div>
    </div>
    <div className="container-shop pt-3 lg:hidden"><Search plain /></div>
    <CategoryBar categories={categories} className="flex flex-wrap justify-center gap-x-9 pt-4" linkClassName="py-2 underline-offset-4" />
  </header>
);

const HEADERS: Record<Theme, React.ComponentType<Props>> = {
  catalogue: CatalogueHeader,
  shelf: ShelfHeader,
  showcase: ShowcaseHeader,
};

const Header = (props: Props) => {
  const ThemedHeader = HEADERS[useStore().shop.theme];
  return <ThemedHeader {...props} />;
};

const CategoryBar = ({ categories, ...look }: Props & { className: string; linkClassName: string }) => {
  const t = useTranslations("shop.shell");
  return (
    categories.length > 1 && (
      <nav aria-label={t("categories")} className="container-shop hidden lg:block">
        <CategoryLinks categories={categories} limit={7} {...look} />
      </nav>
    )
  );
};

/** On phones it takes the row below the shop's name. */
const Search = ({ className, plain }: { className?: string; plain?: boolean }) => (
  <div className={cn("w-full max-lg:order-last", className)}>
    {/* useSearchParams needs a boundary. */}
    <Suspense>
      <SearchForm className={plain ? "border-x-0 border-t-0 [&_input]:px-0" : ""} />
    </Suspense>
  </div>
);

const HomeLink = ({ className, large, plate }: { className?: string; large?: boolean; plate?: boolean }) => {
  const { name, logo } = useStore().shop;
  return (
    <Link href="/" className={cn("min-w-0", className)}>
      <ShopName name={name} logo={logo} large={large} plate={plate} />
      <LinkProgress />
    </Link>
  );
};

const AccountLink = ({ className }: { className?: string }) => {
  const t = useTranslations("shop");
  const { user } = useStore();
  const label = user ? t("shell.yourAccount") : t("common.signIn");
  return (
    <Link href={user ? "/profile" : "/login"} title={label} className={cn("grid size-11 shrink-0 place-items-center", className)}>
      <UserRound className="size-6" aria-hidden />
      <span className="sr-only">{label}</span>
    </Link>
  );
};

const CartLink = ({ inverted }: { inverted?: boolean }) => {
  const t = useTranslations("shop.shell");
  const count = useStore().cart?.count ?? 0;
  return (
    <Link href="/cart" className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 font-medium hover:underline">
      <ShoppingBag className="size-6 shrink-0" aria-hidden />
      <span className="max-lg:sr-only">{t("cart")}</span>
      {count > 0 && (
        <span
          className={cn(
            "-ml-1 min-w-6 rounded-full border px-1.5 text-center text-sm leading-[1.375rem] font-semibold tabular-nums",
            inverted ? "border-current bg-white text-ink" : "border-brand-edge bg-brand text-on-brand"
          )}
        >
          <span aria-hidden>{count}</span>
          <span className="sr-only">{t("items", { count })}</span>
        </span>
      )}
    </Link>
  );
};

export default Header;
