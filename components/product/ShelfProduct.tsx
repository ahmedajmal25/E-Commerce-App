import ProductImage from "@/components/store/ProductImage";
import PriceNote from "@/components/store/PriceNote";
import ProductPrice from "@/components/store/ProductPrice";
import { cn } from "@/lib/utils";
import BuyBox from "./BuyBox";
import type { ProductLayoutProps } from "./layouts";
import OptionPicker from "./OptionPicker";
import ProductFacts from "./ProductFacts";
import RatingLink from "./RatingLink";

/** A large photo that stays in view, with everything needed to decide beside it. */
const ShelfProduct = ({ product, shop, breadcrumb }: ProductLayoutProps) => {
  const { name, image, category, rating, description, options } = product;
  return (
    <div className="container-shop pt-4 lg:pt-6">
      {breadcrumb}
      <div className={cn("grid grid-cols-1 items-start gap-x-16 gap-y-7", image ? "lg:grid-cols-[1.2fr_1fr]" : "lg:grid-cols-[1.4fr_1fr]")}>
        {image && (
          <div className="relative aspect-square overflow-hidden rounded-card max-lg:max-h-[70vh] max-lg:w-full lg:sticky lg:top-24 lg:aspect-auto lg:h-[min(calc(100dvh-8rem),46rem)]">
            <ProductImage key={image} src={image} alt={name} icon={category.icon} sizes="(min-width: 1024px) 55vw, 100vw" priority />
          </div>
        )}
        <div className={cn("grid min-w-0 gap-7", !image && "contents")}>
          <div className={cn("space-y-3", !image && "lg:row-start-1")}>
            <h1 className={cn("sign text-3xl text-pretty wrap-anywhere", image ? "sm:text-5xl" : "sm:text-6xl")}>{name}</h1>
            <RatingLink rating={rating} />
          </div>
          <div className={cn("space-y-6", !image && "rounded-card border border-line p-5 sm:p-7 lg:row-span-2")}>
            <div className="space-y-1.5">
              <p className="text-3xl tracking-tight"><ProductPrice product={product} /></p>
              <PriceNote content={product.content} />
            </div>
            {options.length > 0 && <OptionPicker product={product} />}
            <BuyBox key={product.id} product={product} />
          </div>
          <div className="space-y-7">
            {description && <p className="max-w-prose text-lg leading-relaxed whitespace-pre-line">{description}</p>}
            <ProductFacts product={product} shop={shop} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShelfProduct;
