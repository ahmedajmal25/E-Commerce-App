import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import { cn } from "@/lib/utils";
import Link from "next/link";
import React from "react";

interface Props {
  name: string;
  price: string;
  image: string;
  /** null when the product is no longer sold. */
  slug: string | null;
  icon?: string;
  quantity?: number;
  currency?: string;
}

const MiniProductCard = ({ name, price, image, slug, icon, quantity, currency }: Props) => {
  const className =
    "w-[220px] shrink-0 whitespace-normal rounded-lg shadow-md bg-white flex flex-col items-center gap-3 px-4 py-5";
  const content = (
    <>
      <div className="w-[160px] h-[160px] rounded-md overflow-hidden relative">
        <ProductImage src={image} alt={name} icon={icon} />
      </div>
      <p className="text-center text-base font-medium text-gray-800">{name}</p>
      <p className="text-[16px] text-center font-bold text-black mt-auto">
        <Price amount={price} currency={currency} />
        {quantity && quantity > 1 && <span className="font-normal text-gray-600"> × {quantity}</span>}
      </p>
    </>
  );

  return slug ? (
    <Link href={`/products/${slug}`} className={cn(className, "transition-all duration-300 hover:shadow-lg")}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
};

export default MiniProductCard;
