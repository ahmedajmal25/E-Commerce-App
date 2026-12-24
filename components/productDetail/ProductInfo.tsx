import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import type { ProductDetail } from "@/lib/types";
import React from "react";
import ProductActions from "./ProductActions";

const ProductInfo = ({ product }: { product: ProductDetail }) => {
  return (
    <div className="bg-gray-50 py-10 flex items-start flex-wrap gap-12 main-max-width padding-x mx-auto">
      <div className="w-[350px] h-[400px] relative overflow-hidden rounded-lg shadow-sm border border-gray-200">
        <ProductImage src={product.image} alt={product.name} icon={product.category.icon} />
      </div>

      <div className="flex flex-1 flex-col gap-6 max-w-[500px] max-md:w-full">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-bold">{product.name}</h1>
          <p className="text-2xl font-semibold text-black">
            <Price amount={product.price} />
          </p>
          <p className="text-sm text-gray-600">
            {product.stock === 0
              ? "Out of stock"
              : product.stock <= 5
                ? `Only ${product.stock} left`
                : "In stock"}
          </p>
        </div>

        {product.description && (
          <div>
            <h2 className="font-medium text-lg mb-3">Details</h2>
            <p className="text-gray-600 leading-6 text-[14px] whitespace-pre-line">
              {product.description}
            </p>
          </div>
        )}

        <ProductActions product={product} />
      </div>
    </div>
  );
};

export default ProductInfo;
