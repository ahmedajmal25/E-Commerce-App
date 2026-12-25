"use client";

import ProductGrid from "@/components/catalogue/ProductGrid";
import { buttonStyles } from "@/components/form/buttonStyles";
import { useStore } from "@/components/store/StoreProvider";
import Link from "next/link";

const Wishlist = () => {
  const { wishlist = [] } = useStore();
  return wishlist.length ? (
    <ProductGrid products={wishlist} />
  ) : (
    <div className="flex flex-col items-start gap-4">
      <p>Nothing saved yet. Use “Save to wishlist” on a product to keep it here.</p>
      <Link href="/products" className={buttonStyles()}>See all products</Link>
    </div>
  );
};

export default Wishlist;
