import type { Category } from "@/lib/types";
import React from "react";
import CategoryCard from "./CategoryCard";

const CategorySection = ({ categories }: { categories: Category[] }) => {
  if (!categories.length) return null;
  return (
    <section className="main-max-width padding-x mx-auto">
      <h2 className="my-9 text-center text-xl font-bold text-gray-800">
        Browse By Category
      </h2>

      <div className="flex justify-center flex-wrap gap-8">
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </div>
    </section>
  );
};

export default CategorySection;
