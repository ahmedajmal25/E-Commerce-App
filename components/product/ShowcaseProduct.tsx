import ProductImage from "@/components/store/ProductImage";
import PriceNote from "@/components/store/PriceNote";
import ProductPrice from "@/components/store/ProductPrice";
import { cn } from "@/lib/utils";
import BuyBox from "./BuyBox";
import type { ProductLayoutProps } from "./layouts";
import OptionPicker from "./OptionPicker";
import ProductFacts from "./ProductFacts";
import RatingLink from "./RatingLink";

/** The photo fills half the screen, edge to edge. Without one, the name takes the stage. */
const ShowcaseProduct = ({ product, shop, breadcrumb }: ProductLayoutProps) => {
  const { name, image, category, rating, description, options } = product;
  return (
    <div className={cn(!image && "pt-10 lg:pt-16", image && "grid items-start lg:grid-cols-2")}>
      {image && (
        <div className="relative aspect-[4/5] overflow-hidden lg:sticky lg:top-18 lg:aspect-auto lg:h-[calc(100dvh-4.5rem)]">
          <ProductImage key={image} src={image} alt={name} icon={category.icon} sizes="(min-width: 1024px) 50vw, 100vw" priority />
        </div>
      )}
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-8 px-4 sm:px-8",
          image ? "max-w-[40rem] py-8 lg:py-16" : "max-w-5xl items-center text-center lg:py-12"
        )}
      >
        <div className={cn("space-y-4", !image && "flex flex-col items-center")}>
          {breadcrumb}
          <h1 className={cn("sign text-4xl text-pretty wrap-anywhere", image ? "lg:text-6xl" : "sm:text-6xl lg:text-7xl")}>{name}</h1>
          <p className="text-2xl"><ProductPrice product={product} /></p>
          <PriceNote content={product.content} />
          <RatingLink rating={rating} />
        </div>
        <div className="w-full max-w-md space-y-7 text-left">
          {options.length > 0 && <OptionPicker product={product} />}
          <BuyBox key={product.id} product={product} />
        </div>
        {description && <p className="max-w-[38rem] text-left text-lg whitespace-pre-line lg:text-xl">{description}</p>}
        <ProductFacts product={product} shop={shop} className="w-full max-w-2xl text-left" />
      </div>
    </div>
  );
};

export default ShowcaseProduct;
