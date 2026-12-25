import CategoryIcon from "@/components/store/CategoryIcon";
import LinkProgress from "@/components/store/LinkProgress";
import ProductImage from "@/components/store/ProductImage";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface Props {
  categories: Category[];
  /** Each category shows the photo of the first of these that belongs to it. */
  products?: Product[];
  /** In a single row, which scrolls sideways on phones. */
  row?: boolean;
}

/** The categories, each with a photo of something in it. */
const Directory = ({ categories, products = [], row }: Props) => (
  <ul className={cn("gap-x-3 gap-y-6 sm:gap-x-4", row ? "scroller lg:mx-0 lg:grid lg:px-0" : "grid grid-cols-2", COLUMNS[columnsFor(categories.length, row)])}>
    {categories.map(({ slug, name, icon }) => (
      <li key={slug} className={cn("min-w-0", row && "w-36 sm:w-44 lg:w-auto")}>
        <Link href={`/categories/${slug}`} className="group block text-ink">
          <span className={cn("relative block overflow-hidden rounded-card", categories.length > 3 ? "aspect-square" : "aspect-square lg:aspect-[16/9]")}>
            <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]">
              <Photo src={products.find(({ category, image }) => image && category.slug === slug)?.image} icon={icon} />
            </span>
          </span>
          <span className="mt-2.5 block leading-snug font-semibold wrap-anywhere hyphens-auto group-hover:underline">{name}</span>
          <LinkProgress />
        </Link>
      </li>
    ))}
  </ul>
);

const Photo = ({ src, icon }: { src?: string; icon: string }) =>
  src ? (
    <ProductImage src={src} alt="" icon={icon} sizes="(min-width: 1024px) 25vw, 50vw" />
  ) : (
    <span className="absolute inset-0 grid place-items-center bg-brand-soft text-brand-text">
      <CategoryIcon icon={icon} className="size-2/5 max-w-20 stroke-[1.25]" />
    </span>
  );

const COLUMNS: Record<number, string> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-6",
};

/** As many as fill the rows best. */
function columnsFor(count: number, row?: boolean) {
  if (row || count <= 3) return Math.min(Math.max(count, 2), 6);
  const emptyWith = (columns: number) => (columns - (count % columns)) % columns;
  return [5, 4, 3].reduce((best, columns) => (emptyWith(columns) < emptyWith(best) ? columns : best));
}

export default Directory;
