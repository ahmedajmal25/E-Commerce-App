import ProductImage from "@/components/store/ProductImage";
import PriceNote from "@/components/store/PriceNote";
import ProductPrice from "@/components/store/ProductPrice";
import { cn } from "@/lib/utils";
import BuyBox from "./BuyBox";
import OptionPicker from "./OptionPicker";
import ProductFacts from "./ProductFacts";
import type { ProductLayoutProps } from "./layouts";
import RatingLink from "./RatingLink";

/** An entry in the catalogue: the facts on the left, the order slip on the right. */
const CatalogueProduct = ({ product, shop, breadcrumb }: ProductLayoutProps) => {
  const { name, sku, image, description, category, rating, options } = product;
  return (
    <div className="container-shop pt-4 lg:pt-6">
      {breadcrumb}
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-2">
          <h1 className="sign text-2xl text-pretty wrap-anywhere sm:text-4xl">{name}</h1>
          {sku && <p className="text-lg break-all text-ink-soft">{sku}</p>}
          <RatingLink rating={rating} />
        </div>
        <div className="space-y-5 rounded-card border border-line p-5 shadow-[0_8px_30px_rgb(0_0_0/0.06)] sm:p-6 lg:sticky lg:top-24 lg:row-span-2">
          <p className="sign text-3xl"><ProductPrice product={product} /></p>
          <PriceNote content={product.content} />
          {options.length > 0 && <OptionPicker product={product} />}
          <BuyBox key={product.id} product={product} />
        </div>
        <div className={cn("grid items-start gap-x-8 gap-y-6", image && "sm:grid-cols-2")}>
          {image && (
            <div className="relative aspect-square overflow-hidden rounded-card">
              <ProductImage key={image} src={image} alt={name} icon={category.icon} sizes="(min-width: 640px) 30rem, 100vw" priority />
            </div>
          )}
          <div className="space-y-6">
            {description && <p className="max-w-prose text-lg leading-relaxed whitespace-pre-line">{description}</p>}
            {/* The code is up there with the name. */}
            <ProductFacts product={{ ...product, sku: "" }} shop={shop} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CatalogueProduct;
