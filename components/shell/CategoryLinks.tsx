"use client";

import LinkProgress from "@/components/store/LinkProgress";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface Props {
  categories: Category[];
  /** Show this many, and link to a page with all of them. */
  limit?: number;
  className?: string;
  linkClassName?: string;
  onNavigate?: () => void;
}

const CategoryLinks = ({ categories, limit = Infinity, className, linkClassName, onNavigate }: Props) => {
  const t = useTranslations("shop");
  const path = usePathname();
  const tooMany = categories.length > limit;
  const shown = tooMany ? categories.slice(0, limit - 1) : categories;
  const links = [
    { name: t("common.allProducts"), href: "/products" },
    // With a single category, it holds everything anyway.
    ...(categories.length > 1 ? shown.map(({ name, slug }) => ({ name, href: `/categories/${slug}` })) : []),
    ...(tooMany ? [{ name: t("shell.allCategories", { count: categories.length }), href: "/categories" }] : []),
  ];
  return (
    <ul className={className}>
      {links.map(({ name, href }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={path === href ? "page" : undefined}
            className={cn("block decoration-brand-edge decoration-2 underline-offset-8 hover:underline aria-[current]:underline", linkClassName)}
          >
            {name}
            <LinkProgress />
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default CategoryLinks;
