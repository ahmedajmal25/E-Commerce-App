import { shopTheme } from "@/components/store/theme";
import type { ListRow } from "@/lib/manage-types";
import { useFormat } from "@/lib/platform/useFormat";
import type { Theme } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Plus, Search, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";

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
  catalogue: [7, 4],
  shelf: [8, 3],
  showcase: [4, 2],
};

const hasPhoto = ({ image }: MockProduct) => /^(https?:|\/)/.test(image);

/** A simple drawing of one of the three storefront themes, with the owner's own products. */
const ShopMock = ({ name, accent, theme, currency, logo, products, categories, small }: Props) => {
  const t = useTranslations("platform.mock");
  const { money } = useFormat();
  // Sizes and colors of one product share a name; the shop lists it once.
  const unique = products.filter((product, i) => products.findIndex((other) => other.name === product.name) === i);
  const shown = unique.slice(0, SHOWN[theme][small ? 1 : 0]);
  const photos = unique.filter(hasPhoto).slice(0, theme === "showcase" ? 1 : 2);
  const title = name || t("yourShop");
  const pad = small ? "px-2" : "px-4";
  const centred = theme === "showcase";
  const panel = "bg-linear-to-br from-brand to-brand-glow text-on-brand";

  return (
    <div
      // The shop's own colours, instead of the dashboard's.
      style={shopTheme(accent) as CSSProperties}
      className={cn("overflow-hidden rounded-md border border-line bg-white leading-tight text-ink", small ? "text-[0.5625rem]" : "text-[0.9375rem]")}
    >
      <div className={cn("flex items-center gap-[0.6em] border-b border-line py-[0.7em]", pad)}>
        {centred && <Search className="size-[1.1em] flex-none" aria-hidden />}
        <span className={cn("flex min-w-0 items-center gap-[0.5em]", centred && "flex-1 justify-center")}>
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview or a file from Django
            <img src={logo} alt="" className="size-[2em] flex-none rounded-sm object-contain" />
          )}
          <span className="min-w-0 truncate text-[1.15em] font-bold">{title}</span>
        </span>
        {!centred && (
          <span className="ml-auto flex h-[1.8em] w-[30%] justify-end rounded-full bg-tile p-[0.2em]">
            <span className="aspect-square h-full rounded-full bg-brand" />
          </span>
        )}
        <ShoppingBag className="size-[1.2em] flex-none" aria-hidden />
      </div>

      {theme === "catalogue" ? (
        <div className={cn("space-y-[0.8em] py-[0.8em]", pad)}>
          <p className={cn("truncate rounded-[0.5em] p-[0.8em] text-[1.3em] font-bold", panel)}>{title}</p>
          <ul className="rounded-[0.5em] border border-line px-[0.6em]">
            {shown.map((product, i) => (
              <li key={i} className="flex items-center gap-[0.8em] border-b border-line py-[0.45em] last:border-0">
                <Picture product={product} className="size-[2.2em] flex-none rounded-[0.3em]" />
                <span className="min-w-0 flex-1 truncate">{product.name}</span>
                <span className="font-bold tabular-nums">{money(product.price, currency)}</span>
                <span className="grid size-[1.7em] flex-none place-items-center rounded-[0.3em] bg-brand-soft text-brand-text">
                  <Plus className="size-[1em]" aria-hidden />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : theme === "shelf" ? (
        <div className={cn("space-y-[0.8em] py-[0.8em]", pad)}>
          <Categories names={categories.slice(0, small ? 2 : 5)} />
          <div className="flex h-[8em] gap-[0.5em]">
            <p className={cn("min-w-0 flex-[4] overflow-hidden rounded-[0.8em] p-[0.6em] text-[1.4em] font-bold wrap-anywhere", panel)}>{title}</p>
            {photos.map((product, i) => (
              <Picture key={i} product={product} className="h-full w-0 flex-[3] rounded-[0.8em]" />
            ))}
          </div>
          <ul className={cn("grid grid-cols-3 gap-[0.7em]", !small && "sm:grid-cols-4")}>
            {shown.map((product, i) => (
              <li key={i} className="min-w-0">
                <span className="relative block">
                  <Picture product={product} className="aspect-square w-full rounded-[0.8em]" />
                  <span className="absolute right-[0.3em] bottom-[0.3em] grid size-[1.7em] place-items-center rounded-full bg-brand text-on-brand">
                    <Plus className="size-[1em]" aria-hidden />
                  </span>
                </span>
                <NameAndPrice product={product} price={money(product.price, currency)} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <p className={cn("py-[0.4em] text-[2.2em] leading-none font-medium tracking-tight wrap-anywhere", pad)}>{title}</p>
          {photos.map((product, i) => (
            <Picture key={i} product={product} className={cn("w-full", small ? "h-[7em]" : "h-[14em]")} />
          ))}
          <ul className={cn("grid grid-cols-12 gap-[0.7em] py-[0.8em]", pad)}>
            {shown.map((product, i) => (
              <li key={i} className={cn("min-w-0", i % 4 === 0 || i % 4 === 3 ? "col-span-7" : "col-span-5")}>
                <Picture product={product} className={cn("w-full", small ? "h-[6em]" : "h-[11em]")} />
                <NameAndPrice product={product} price={money(product.price, currency)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

const Categories = ({ names }: { names: string[] }) => {
  const t = useTranslations("platform.mock");
  return (
    <p className="flex gap-x-[1.2em] overflow-hidden whitespace-nowrap text-ink-soft">
      <span className="font-bold text-ink">{t("all")}</span>
      {names.map((name) => <span key={name}>{name}</span>)}
    </p>
  );
};

const NameAndPrice = ({ product, price }: { product: MockProduct; price: string }) => (
  <>
    <span className="mt-[0.4em] line-clamp-2 [overflow-wrap:anywhere]">{product.name}</span>
    <span className="block font-bold tabular-nums">{price}</span>
  </>
);

/** Without a photo there's a plain tile in a light shade of the shop's colour. */
const Picture = ({ product, className }: { product: MockProduct; className: string }) =>
  hasPhoto(product) ? (
    // eslint-disable-next-line @next/next/no-img-element -- any address from the owner's list
    <img src={product.image} alt="" loading="lazy" className={cn("block bg-tile object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("block bg-brand-soft", className)} />
  );

export default ShopMock;
