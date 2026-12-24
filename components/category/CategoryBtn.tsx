import CategoryIcon from "@/components/store/CategoryIcon";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import React from "react";

const CategoryBtn = ({ category, active }: { category: Category; active?: boolean }) => {
  return (
    <Link
      href={`/categories/${category.slug}`}
      aria-current={active ? "page" : undefined}
      className={cn("cat-btn", active && "ring-2 ring-black")}
    >
      <div className="w-[40px] h-[40px] bg-white rounded-full overflow-hidden flex items-center justify-center shadow-sm">
        <CategoryIcon icon={category.icon} className="size-5" />
      </div>
      <p className="font-semibold text-gray-800 text-[16px]">{category.name}</p>
    </Link>
  );
};

export default CategoryBtn;
