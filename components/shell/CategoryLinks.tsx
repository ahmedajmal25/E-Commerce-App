"use client";

import LinkProgress from "@/components/store/LinkProgress";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface Props {
  categories: Category[];
  className?: string;
  linkClassName?: string;
  onNavigate?: () => void;
}

const CategoryLinks = ({ categories, className, linkClassName, onNavigate }: Props) => {
  const path = usePathname();
  const links = [
    { name: "All products", href: "/products" },
    ...categories.map(({ name, slug }) => ({ name, href: `/categories/${slug}` })),
  ];
  return (
    <ul className={className}>
      {links.map(({ name, href }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={path === href ? "page" : undefined}
            className={cn("block whitespace-nowrap decoration-brand-edge decoration-2 underline-offset-8 hover:underline aria-[current]:underline", linkClassName)}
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
