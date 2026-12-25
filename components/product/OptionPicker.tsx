import LinkProgress from "@/components/store/LinkProgress";
import Price from "@/components/store/Price";
import type { ProductDetail } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";

/** Each option is a product with its own page, so choosing one is following a link. */
const OptionPicker = ({ product }: { product: ProductDetail }) => {
  const { options } = product;
  const pricesDiffer = new Set(options.map(({ price }) => price)).size > 1;
  return (
    <nav aria-label="Options">
      <p className="mb-2">Option: <span className="font-semibold">{product.option}</span></p>
      <ul className="flex flex-wrap gap-2">
        {options.map(({ option, slug, stock, price }) => {
          const chosen = slug === product.slug;
          return (
            <li key={slug}>
              <Link
                href={`/products/${slug}`}
                scroll={false}
                replace
                aria-current={chosen ? "true" : undefined}
                className={cn(
                  "flex h-full min-h-11 min-w-11 flex-col items-center justify-center rounded-[4px] border px-4 py-1.5 leading-tight",
                  chosen ? "border-ink font-semibold ring-1 ring-ink" : "border-edge hover:bg-wash",
                  !stock && "border-dashed text-ink-soft"
                )}
              >
                <span className={cn(!stock && "line-through")}>{option}</span>
                {pricesDiffer && <span className="text-sm font-normal"><Price amount={price} /></span>}
                {!stock && <span className="text-sm font-normal">Sold out</span>}
                <LinkProgress />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default OptionPicker;
