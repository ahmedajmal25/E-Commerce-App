"use client";

import { useStore } from "@/components/store/StoreProvider";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Category } from "@/lib/types";
import { Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import CategoryLinks from "./CategoryLinks";
import SearchForm from "./SearchForm";

const MobileMenu = ({ categories }: { categories: Category[] }) => {
  const { shop, user } = useStore();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Menu" className="-ml-2.5 grid size-11 shrink-0 place-items-center lg:hidden">
        <Menu className="size-6" aria-hidden />
      </SheetTrigger>
      <SheetContent side="left" className="w-[min(22rem,88vw)] gap-6 overflow-y-auto p-5">
        <SheetTitle className="sign pr-10 text-xl text-ink">{shop.name}</SheetTitle>
        <SheetDescription className="sr-only">Search, categories and your account</SheetDescription>
        <SearchForm onSearch={close} />
        <nav aria-label="Categories">
          <CategoryLinks categories={categories} onNavigate={close} linkClassName="sign whitespace-normal py-2 text-2xl" />
        </nav>
        <ul className="border-t border-line pt-4 text-lg">
          <li>
            <Link href={user ? "/profile" : "/login"} onClick={close} className="block py-2">
              {user ? "Your account" : "Sign in"}
            </Link>
          </li>
          <li><Link href="/orders" onClick={close} className="block py-2">Find an order</Link></li>
        </ul>
      </SheetContent>
    </Sheet>
  );
};

export default MobileMenu;
