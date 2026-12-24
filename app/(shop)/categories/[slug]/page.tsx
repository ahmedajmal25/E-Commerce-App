import ProductBrowser from "@/components/category/ProductBrowser";
import { getCategories, getProducts, pageNumber } from "@/lib/api";
import { notFound } from "next/navigation";
import React from "react";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

async function findCategory(slug: string) {
  return (await getCategories()).find((category) => category.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  return { title: (await findCategory((await params).slug)).name };
}

const CategoryPage = async ({ params, searchParams }: Props) => {
  const { slug } = await params;
  const category = await findCategory(slug);
  const page = pageNumber((await searchParams).page);
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts({ category: slug, page }),
  ]);

  return (
    <ProductBrowser
      title={category.name}
      path={`/categories/${slug}`}
      activeCategory={slug}
      {...{ categories, products, page }}
    />
  );
};

export default CategoryPage;
