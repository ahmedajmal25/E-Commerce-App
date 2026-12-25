import LinkProgress from "@/components/store/LinkProgress";
import Price from "@/components/store/Price";
import type { ProductDetail } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** Each option is a product with its own page, so choosing one is following a link. */
const OptionPicker = ({ product }: { product: ProductDetail }) => {
  const t = useTranslations("shop");
  const { options } = product;
  const pricesDiffer = new Set(options.map(({ price }) => price)).size > 1;
  return (
    <nav aria-label={t("product.options")}>
      <p className="mb-2">{t.rich("product.option", { option: product.option, b: (chunks) => <span className="font-semibold">{chunks}</span> })}</p>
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
                  "flex h-full min-h-11 min-w-11 flex-col items-center justify-center rounded-shop border px-4 py-1.5 leading-tight transition-colors",
                  chosen ? "border-ink bg-ink font-semibold text-white" : "border-edge hover:border-ink",
                  !stock && "border-dashed", !stock && !chosen && "text-ink-soft"
                )}
              >
                <span className={cn(!stock && "line-through")}>{option}</span>
                {pricesDiffer && <span className="text-sm font-normal"><Price amount={price} /></span>}
                {!stock && <span className="text-sm font-normal">{t("common.soldOut")}</span>}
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
