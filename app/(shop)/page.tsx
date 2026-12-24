import CategorySection from "@/components/home/CategorySection";
import Hero from "@/components/home/Hero";
import ProductSection from "@/components/home/ProductSection";
import { getCategories, getProducts, getShop } from "@/lib/api";
import React from "react";

const HomePage = async () => {
  const shop = await getShop();
  if (!shop.is_open) return null; // The layout says "opening soon".
  const [categories, featured] = await Promise.all([
    getCategories(),
    getProducts({ featured: "true", page_size: 8 }),
  ]);

  return (
    <>
      <Hero title={shop.tagline || shop.name} text={shop.description} />
      <CategorySection categories={categories} />
      <ProductSection id="product_section" title="Featured Products" products={featured.results} />
    </>
  );
};

export default HomePage;
