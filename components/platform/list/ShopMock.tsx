import type { ListRow } from "@/lib/manage-types";
import { readableOn } from "@/lib/platform/draft";
import { useFormat } from "@/lib/platform/useFormat";
import type { Theme } from "@/lib/types";
import { useTranslations } from "next-intl";

export type MockProduct = Pick<ListRow, "name" | "price" | "image" | "category">;

interface Props {
  name: string;
  accent: string;
  theme: Theme;
  currency: string;
  logo?: string | null;
  products: MockProduct[];
  categories: string[];
  /** A thumbnail for the theme picker. */
  small?: boolean;
}

/** How many products each layout shows here: many rows, a grid, or a few large ones. */
const SHOWN: Record<Theme, [full: number, small: number]> = {
  catalogue: [8, 5],
  shelf: [8, 6],
  showcase: [4, 2],
};

/** A simple drawing of one of the three storefront themes, with the owner's own products. */
const ShopMock = ({ name, accent, theme, currency, logo, products, categories, small }: Props) => {
  const t = useTranslations("platform.mock");
  const { money } = useFormat();
  // Sizes and colors of one product share a name; the shop lists it once.
  const unique = products.filter((product, i) => products.findIndex((other) => other.name === product.name) === i);
  const shown = unique.slice(0, SHOWN[theme][small ? 1 : 0]);
  const size = small ? "text-[0.5625rem]" : "text-[0.9375rem]";

  return (
    <div className={`overflow-hidden rounded-md border border-(--line) bg-white leading-tight ${size}`}>
      <div
        className={`flex items-center gap-2 font-bold ${small ? "p-2" : "px-4 py-3"}`}
        style={{ background: accent, color: readableOn(accent) }}
      >
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element -- a local preview or a file from Django
          <img src={logo} alt="" className={`flex-none rounded-sm bg-white object-contain ${small ? "size-4" : "size-8"}`} />
        )}
        <span className="min-w-0 text-[1.35em] [overflow-wrap:anywhere]">{name || t("yourShop")}</span>
      </div>
      <p className={`flex gap-x-[1.2em] overflow-hidden whitespace-nowrap border-b border-(--line) ${small ? "px-2 py-1" : "px-4 py-2"}`}>
        <span className="font-bold">{t("all")}</span>
        {categories.slice(0, small ? 2 : 6).map((category) => (
          <span key={category}>{category}</span>
        ))}
      </p>
      {theme === "catalogue" ? (
        <ul className={small ? "px-2" : "px-4"}>
          {shown.map((product, i) => (
            <li key={i} className="flex items-center gap-[0.8em] border-b border-(--line) py-[0.6em] last:border-0">
              <Picture src={product.image} className="size-[2.2em] flex-none" />
              <span className="min-w-0 flex-1 truncate">{product.name}</span>
              <span className="font-bold tabular-nums">{money(product.price, currency)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul
          className={`grid gap-[0.8em] ${small ? "p-2" : "p-4"} ${theme === "showcase" ? "grid-cols-2" : `grid-cols-3 ${small ? "" : "sm:grid-cols-4"}`}`}
        >
          {shown.map((product, i) => (
            <li key={i} className="min-w-0">
              <Picture src={product.image} className={`w-full ${theme === "showcase" ? "aspect-[4/5]" : "aspect-square"}`} />
              <span className={`mt-1 block [overflow-wrap:anywhere] ${theme === "showcase" ? "text-[1.15em]" : ""} line-clamp-2`}>
                {product.name}
              </span>
              <span className="block font-bold tabular-nums">{money(product.price, currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Without a photo the shop shows an empty tile, so this does too. */
const Picture = ({ src, className }: { src: string; className: string }) =>
  /^(https?:|\/)/.test(src) ? (
    // eslint-disable-next-line @next/next/no-img-element -- any address from the owner's list
    <img src={src} alt="" loading="lazy" className={`rounded-sm bg-(--ground) object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`block rounded-sm bg-(--ground) ${className}`} />
  );

export default ShopMock;
