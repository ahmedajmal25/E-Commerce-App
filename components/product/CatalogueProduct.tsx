import ProductImage from "@/components/store/ProductImage";
import PriceNote from "@/components/store/PriceNote";
import ProductPrice from "@/components/store/ProductPrice";
import BuyBox from "./BuyBox";
import OptionPicker from "./OptionPicker";
import ProductFacts from "./ProductFacts";
import type { ProductLayoutProps } from "./layouts";
import RatingLink from "./RatingLink";

/** An entry in the catalogue: the facts on the left, the order slip on the right. */
const CatalogueProduct = ({ product, shop, breadcrumb }: ProductLayoutProps) => {
  const { name, sku, image, description, category, rating, options } = product;
  return (
    <div className="container-shop py-5 lg:py-8">
      {breadcrumb}
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-2">
          <h1 className="sign text-2xl text-pretty wrap-anywhere sm:text-4xl">{name}</h1>
          {sku && <p className="text-lg break-all text-ink-soft">{sku}</p>}
          <RatingLink rating={rating} />
        </div>
        <div className="space-y-5 rounded-shop border-2 border-ink p-5 lg:sticky lg:top-24 lg:row-span-2">
          <p className="sign text-3xl"><ProductPrice product={product} /></p>
          <PriceNote content={product.content} />
          {options.length > 0 && <OptionPicker product={product} />}
          <BuyBox key={product.id} product={product} />
        </div>
        <div className="flex flex-col gap-x-8 gap-y-6 sm:flex-row sm:flex-wrap">
          {image && (
            <div className="relative aspect-square w-full overflow-hidden rounded-shop sm:w-72">
              <ProductImage key={image} src={image} alt={name} icon={category.icon} sizes="(min-width: 640px) 18rem, 100vw" priority />
            </div>
          )}
          {description && <p className="max-w-prose min-w-64 flex-1 whitespace-pre-line">{description}</p>}
          {/* The code is up there with the name. */}
          <ProductFacts product={{ ...product, sku: "" }} shop={shop} className="w-full" />
        </div>
      </div>
    </div>
  );
};

export default CatalogueProduct;
