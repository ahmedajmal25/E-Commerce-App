import Directory from "@/components/home/Directory";
import { getCategories } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "All categories" };

const CategoriesPage = async () => (
  <div className="container-shop py-10">
    <h1 className="sign mb-6 text-3xl sm:text-4xl">All categories</h1>
    <Directory categories={await getCategories()} />
  </div>
);

export default CategoriesPage;
