import CategoryIcon from "@/components/store/CategoryIcon";
import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";

const MANY = 9;

// Pale enough for ink on any of them, and next to any shop's colour.
const PAINTS = ["bg-[#ffe9a3]", "bg-[#cdeedd]", "bg-[#ffd6c9]", "bg-[#cfe5fb]", "bg-[#e4daf9]", "bg-[#fbd5e4]"];

interface Props {
  categories: Category[];
  limit?: number;
  /** Each category shows the photo of one of these, if it's among them. */
  products?: Product[];
}

/** The departments, each with its own colour and something from its shelves. */
const Directory = ({ categories, limit = Infinity, products = [] }: Props) => {
  const t = useTranslations("shop.shell");
  const tooMany = categories.length > limit;
  const shown = categories.slice(0, tooMany ? limit - 1 : undefined);
  const photos = new Map(products.filter(({ image }) => image).map(({ category, image }) => [category.slug, image]));
  const tile = "group flex h-full min-h-20 items-center gap-3 overflow-hidden rounded-shop pl-4 leading-snug font-semibold text-ink sm:min-h-24 sm:pl-5 sm:text-lg";
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3", categories.length > MANY && "xl:grid-cols-4")}>
      {shown.map(({ slug, name, icon }, index) => (
        <li key={slug} className="min-w-0">
          <Link href={`/categories/${slug}`} className={cn(tile, PAINTS[index % PAINTS.length])}>
            <span className="min-w-0 flex-1 py-3 wrap-anywhere hyphens-auto group-hover:underline max-sm:pr-3">{name}</span>
            <span className="relative grid h-full w-28 shrink-0 place-items-center overflow-hidden rounded-l-full max-sm:hidden">
              {photos.has(slug) ? (
                <ProductImage src={photos.get(slug) ?? ""} alt="" icon={icon} sizes="112px" />
              ) : (
                <CategoryIcon icon={icon} className="size-10 stroke-[1.25]" />
              )}
            </span>
            <LinkProgress />
          </Link>
        </li>
      ))}
      {tooMany && (
        <li>
          <Link href="/categories" className={cn(tile, "bg-deep pr-4 text-white hover:underline")}>
            {t("allCategories", { count: categories.length })}
            <LinkProgress />
          </Link>
        </li>
      )}
    </ul>
  );
};

export default Directory;
