import CategoryIcon from "@/components/store/CategoryIcon";
import LinkProgress from "@/components/store/LinkProgress";
import type { Category } from "@/lib/types";
import Link from "next/link";

/** The categories, like the board by a department store's lifts. */
const Directory = ({ categories }: { categories: Category[] }) =>
  categories.length > 1 && (
    <section className="container-shop mt-20" aria-labelledby="directory">
      <h2 id="directory" className="mb-4 text-lg font-semibold">Find your way around</h2>
      <ul className="grid gap-x-10 border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-3">
        {categories.map(({ id, slug, name, icon }) => (
          <li key={id} className="border-b border-line">
            <Link
              href={`/categories/${slug}`}
              className="sign flex items-center gap-4 py-4 text-2xl decoration-brand-edge decoration-2 underline-offset-8 hover:underline sm:text-3xl"
            >
              <CategoryIcon icon={icon} className="size-7 shrink-0 stroke-[1.5] text-brand-edge" />
              <span className="min-w-0">{name}</span>
              <LinkProgress />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

export default Directory;
