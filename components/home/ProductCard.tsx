import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import type { Product } from "@/lib/types";
import Link from "next/link";
import React from "react";

const ProductCard = ({ product }: { product: Product }) => {
  return (
    <Link
      href={`/products/${product.slug}`}
      className="w-[260px] rounded-lg shadow-md bg-white flex flex-col items-center gap-4 px-5 py-6 transition-all duration-300 hover:shadow-xl hover:scale-105"
    >
      <div className="w-[200px] h-[200px] rounded-md overflow-hidden relative">
        <ProductImage src={product.image} alt={product.name} icon={product.category.icon} />
      </div>

      <p className="text-center text-lg font-semibold text-gray-800">{product.name}</p>

      <p className="text-[18px] text-center font-bold text-black mt-auto">
        <Price amount={product.price} />
      </p>
      {product.stock === 0 && <p className="text-sm text-red-600 -mt-3">Out of stock</p>}
    </Link>
  );
};

export default ProductCard;
