import CategoryIcon from "@/components/store/CategoryIcon";
import type { Category } from "@/lib/types";
import Link from "next/link";
import React from "react";

const CategoryCard = ({ category }: { category: Category }) => {
  return (
    <Link
      href={`/categories/${category.slug}`}
      className="w-[220px] h-[120px] bg-white rounded-2xl flex flex-col items-center justify-center p-4 shadow-lg transition-transform duration-200 hover:scale-105"
    >
      <div className="bg-gray-100 p-3 rounded-full">
        <CategoryIcon icon={category.icon} className="size-8" />
      </div>
      <p className="font-semibold mt-3 text-gray-800">{category.name}</p>
    </Link>
  );
};

export default CategoryCard;
