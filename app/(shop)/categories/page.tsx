import Directory from "@/components/home/Directory";
import { pageTitle } from "@/components/store/pageTitle";
import { getCategories, getProducts } from "@/lib/api";
import { getTranslations } from "next-intl/server";

export const generateMetadata = pageTitle("categories");

const CategoriesPage = async () => {
  const [t, categories, { results }] = await Promise.all([
    getTranslations("shop.titles"),
    getCategories(),
    getProducts({ page_size: 48 }),
  ]);
  return (
    <div className="container-shop py-8 lg:py-12">
      <h1 className="sign mb-8 text-3xl sm:text-5xl">{t("categories")}</h1>
      <Directory categories={categories} products={results} />
    </div>
  );
};

export default CategoriesPage;
