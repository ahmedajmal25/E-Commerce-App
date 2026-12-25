import LinkProgress from "@/components/store/LinkProgress";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";

const MANY = 9;

/** The categories, like the board by a department store's lifts. */
const Directory = ({ categories, limit = Infinity }: { categories: Category[]; limit?: number }) => {
  const t = useTranslations("shop.shell");
  const many = categories.length > MANY;
  const tooMany = categories.length > limit;
  const links = categories
    .slice(0, tooMany ? limit - 1 : undefined)
    .map(({ slug, name }) => ({ name, href: `/categories/${slug}` }));
  if (tooMany) links.push({ name: t("allCategories", { count: categories.length }), href: "/categories" });
  return (
    <ul className={cn("grid gap-x-6 border-t-2 border-ink sm:gap-x-10 lg:grid-cols-3", many ? "grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2")}>
      {links.map(({ name, href }) => (
        <li key={href} className="flex min-w-0 border-b border-line">
          <Link
            href={href}
            className={cn(
              "flex-1 self-center decoration-brand-edge decoration-2 underline-offset-8 wrap-anywhere hover:underline",
              many ? "py-2.5 leading-snug font-medium" : "sign py-4 text-2xl sm:text-3xl"
            )}
          >
            {name}
            <LinkProgress />
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default Directory;
