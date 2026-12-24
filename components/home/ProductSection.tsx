import type { Product } from "@/lib/types";
import React from "react";
import ProductCard from "./ProductCard";

interface Props {
  id?: string;
  title: string;
  products: Product[];
}

const ProductSection = ({ id, title, products }: Props) => {
  if (!products.length) return null;
  return (
    <section id={id} className="main-max-width padding-x mx-auto my-16 scroll-mt-24">
      <h2 className="my-9 text-center text-xl font-bold text-gray-800">
        {title}
      </h2>

      <div className="flex justify-center flex-wrap gap-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
};

export default ProductSection;
