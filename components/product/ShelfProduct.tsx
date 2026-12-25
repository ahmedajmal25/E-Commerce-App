import ProductImage from "@/components/store/ProductImage";
import PriceNote from "@/components/store/PriceNote";
import ProductPrice from "@/components/store/ProductPrice";
import BuyBox from "./BuyBox";
import type { ProductLayoutProps } from "./layouts";
import OptionPicker from "./OptionPicker";
import ProductFacts from "./ProductFacts";
import RatingLink from "./RatingLink";

/** The photo with everything beside it, or without a photo, the product's shelf ticket. */
const ShelfProduct = ({ product, shop, breadcrumb }: ProductLayoutProps) => {
  const { name, image, category, rating, description, options } = product;

  const buying = (
    <>
      {options.length > 0 && <OptionPicker product={product} />}
      <BuyBox key={product.id} product={product} />
    </>
  );
  const about = description && <p className="max-w-prose text-lg whitespace-pre-line">{description}</p>;
  const facts = <ProductFacts product={product} shop={shop} />;

  if (!image) {
    return (
      <div className="container-shop pt-6">
        {breadcrumb}
        <div className="grid gap-x-12 gap-y-8 rounded-shop border border-t-8 border-line border-t-brand-edge bg-white p-5 sm:p-10 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-4">
            <h1 className="sign text-3xl text-pretty wrap-anywhere sm:text-5xl">{name}</h1>
            <RatingLink rating={rating} />
          </div>
          <div className="space-y-6 self-end">
            <p className="sign text-5xl"><ProductPrice product={product} /></p>
            <PriceNote content={product.content} />
            {buying}
          </div>
        </div>
        <div className="mt-10 grid items-start gap-x-14 gap-y-8 lg:grid-cols-2">
          {about}
          {facts}
        </div>
      </div>
    );
  }
  return (
    <div className="container-shop pt-6">
      {breadcrumb}
      <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="relative aspect-square overflow-hidden rounded-shop max-lg:max-h-[70vh] max-lg:w-full lg:sticky lg:top-6">
          <ProductImage key={image} src={image} alt={name} icon={category.icon} sizes="(min-width: 1024px) 50vw, 100vw" priority />
        </div>
        <div className="flex min-w-0 flex-col gap-7">
          <div className="flex flex-col gap-6 rounded-shop border border-line bg-white p-5 sm:p-7">
            <div className="space-y-3">
              <h1 className="sign text-3xl text-pretty wrap-anywhere sm:text-4xl">{name}</h1>
              <RatingLink rating={rating} />
              <p className="text-3xl"><ProductPrice product={product} /></p>
              <PriceNote content={product.content} />
            </div>
            {buying}
          </div>
          {about}
          {facts}
        </div>
      </div>
    </div>
  );
};

export default ShelfProduct;
