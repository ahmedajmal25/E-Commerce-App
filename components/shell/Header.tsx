"use client";

import LinkProgress from "@/components/store/LinkProgress";
import { useStore } from "@/components/store/StoreProvider";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ShoppingBag, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";
import CategoryLinks from "./CategoryLinks";
import MobileMenu from "./MobileMenu";
import SearchForm from "./SearchForm";
import ShopName from "./ShopName";

/** How many categories fit in the header. */
const LINKS = 8;

/** A slim bar that stays, and below it a row that scrolls away: categories, or the search on phones. */
const Header = ({ categories }: { categories: Category[] }) => {
  const t = useTranslations("shop.shell");
  const { name, logo, theme } = useStore().shop;
  const centred = theme === "showcase";
  return (
    <header className="contents">
      <div className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div
          className={cn(
            "container-shop flex h-15 items-center gap-1 lg:h-18 lg:gap-8",
            centred && "lg:grid lg:grid-cols-[1fr_auto_1fr]"
          )}
        >
          <MobileMenu categories={categories} />
          <Link href="/" className={cn("flex min-h-11 min-w-0 items-center max-lg:flex-1", centred ? "lg:max-w-xl" : "lg:max-w-88")}>
            <ShopName name={name} logo={logo} />
            <LinkProgress />
          </Link>
          <Search className={cn("max-lg:hidden", centred ? "order-first w-full max-w-72" : "mx-auto w-full max-w-xl")} />
          <div className="-mr-2.5 flex shrink-0 justify-end gap-1">
            <AccountLink />
            <CartLink />
          </div>
        </div>
      </div>
      <div className={cn("container-shop pt-3 lg:hidden", centred && "pb-3")}><Search /></div>
      {/* The catalogue has them down the side of its lists. */}
      {theme !== "catalogue" && categories.length > 1 && (
        <nav aria-label={t("categories")} className="container-shop max-lg:hidden">
          <CategoryLinks
            categories={categories}
            limit={LINKS}
            className={cn(
              "-mx-2 flex flex-wrap gap-x-3",
              centred && "justify-center",
              // Two fewer on a small laptop, so the link to all of them stays on the same line.
              categories.length > LINKS && "max-xl:[&>li:nth-last-child(-n+3):not(:last-child)]:hidden"
            )}
            linkClassName="px-2 py-3 text-[0.9375rem] -outline-offset-2 font-medium text-ink-soft hover:text-ink aria-[current]:text-ink"
          />
        </nav>
      )}
    </header>
  );
};

const Search = ({ className }: { className?: string }) => (
  <div className={className}>
    {/* useSearchParams needs a boundary. */}
    <Suspense><SearchForm /></Suspense>
  </div>
);

const ICON = "relative grid size-11 place-items-center rounded-full hover:bg-tile";

const AccountLink = () => {
  const t = useTranslations("shop");
  const { user } = useStore();
  const label = user ? t("shell.yourAccount") : t("common.signIn");
  // On phones it's in the menu.
  return (
    <Link href={user ? "/profile" : "/login"} title={label} className={cn(ICON, "max-sm:hidden")}>
      <UserRound className="size-5.5" aria-hidden />
      <span className="sr-only">{label}</span>
      <LinkProgress />
    </Link>
  );
};

const CartLink = () => {
  const t = useTranslations("shop.shell");
  const count = useStore().cart?.count ?? 0;
  return (
    <Link href="/cart" title={t("cart")} className={ICON}>
      <ShoppingBag className="size-5.5" aria-hidden />
      <span className="sr-only">{t("cart")}</span>
      {count > 0 && (
        <span
          key={count}
          className="bump absolute top-0.5 right-0 min-w-5 rounded-full border border-brand-line bg-brand px-1 text-center text-xs leading-[1.125rem] font-bold text-on-brand tabular-nums"
        >
          <span aria-hidden>{count}</span>
          <span className="sr-only">{t("items", { count })}</span>
        </span>
      )}
      <LinkProgress />
    </Link>
  );
};

export default Header;
