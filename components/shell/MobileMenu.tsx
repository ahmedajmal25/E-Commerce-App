"use client";

import { useStore } from "@/components/store/StoreProvider";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Category } from "@/lib/types";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import CategoryLinks from "./CategoryLinks";
import LanguagePicker from "./LanguagePicker";

const MobileMenu = ({ categories }: { categories: Category[] }) => {
  const t = useTranslations("shop");
  const { shop, user } = useStore();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label={t("shell.menu")} className="-ml-2.5 grid size-11 shrink-0 place-items-center lg:hidden">
        <Menu className="size-6" aria-hidden />
      </SheetTrigger>
      <SheetContent side="left" closeLabel={t("common.close")} className="w-[min(22rem,88vw)] gap-6 overflow-y-auto p-5">
        <SheetTitle className="sign pr-10 text-xl text-ink">{shop.name}</SheetTitle>
        <SheetDescription className="sr-only">{t("shell.menuContents")}</SheetDescription>
        <nav aria-label={t("shell.categories")}>
          <CategoryLinks categories={categories} onNavigate={close} linkClassName={categories.length > 8 ? "py-2 text-lg" : "sign py-2 text-2xl"} />
        </nav>
        <ul className="border-t border-line pt-4 text-lg">
          <li>
            <Link href={user ? "/profile" : "/login"} onClick={close} className="block py-2">
              {user ? t("shell.yourAccount") : t("common.signIn")}
            </Link>
          </li>
          <li><Link href="/orders" onClick={close} className="block py-2">{t("shell.findOrder")}</Link></li>
        </ul>
        <LanguagePicker />
      </SheetContent>
    </Sheet>
  );
};

export default MobileMenu;
