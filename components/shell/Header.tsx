"use client";

import LinkProgress from "@/components/store/LinkProgress";
import { useStore } from "@/components/store/StoreProvider";
import type { Category } from "@/lib/types";
import { ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import CategoryLinks from "./CategoryLinks";
import MobileMenu from "./MobileMenu";
import SearchForm from "./SearchForm";
import ShopName from "./ShopName";

const Header = ({ categories }: { categories: Category[] }) => {
  const { shop, user, cart } = useStore();
  const count = cart?.count ?? 0;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white lg:static">
      <div className="container-shop flex h-16 items-center gap-1 sm:gap-3 lg:h-20 lg:gap-8">
        {/* useSearchParams in the search box needs a boundary. */}
        <Suspense><MobileMenu categories={categories} /></Suspense>
        <Link href="/" className="mr-auto min-w-0">
          <ShopName name={shop.name} logo={shop.logo} />
          <LinkProgress />
        </Link>
        <div className="hidden w-full max-w-sm lg:block">
          <Suspense><SearchForm /></Suspense>
        </div>
        <Link href={user ? "/profile" : "/login"} className="flex h-11 min-w-11 items-center justify-center gap-2 font-medium hover:underline">
          <UserRound className="size-6 shrink-0" aria-hidden />
          <span className="max-w-32 truncate max-lg:sr-only">
            {user ? user.first_name || "Account" : "Sign in"}
          </span>
        </Link>
        <Link href="/cart" className="flex h-11 min-w-11 items-center justify-center gap-2 font-medium hover:underline">
          <ShoppingBag className="size-6 shrink-0" aria-hidden />
          <span className="max-lg:sr-only">Cart</span>
          {count > 0 && (
            <span className="-ml-1 min-w-6 rounded-full border border-brand-edge bg-brand px-1.5 text-center text-sm leading-[1.375rem] font-semibold text-on-brand tabular-nums">
              {count}
              <span className="sr-only">{count === 1 ? " item" : " items"}</span>
            </span>
          )}
        </Link>
      </div>
      {categories.length > 0 && (
        <nav aria-label="Categories" className="container-shop hidden lg:block">
          <CategoryLinks categories={categories} className="flex gap-x-7 overflow-x-auto pb-1" linkClassName="py-2.5" />
        </nav>
      )}
    </header>
  );
};

export default Header;
