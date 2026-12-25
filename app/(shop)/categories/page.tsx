import Directory from "@/components/home/Directory";
import { pageTitle } from "@/components/store/pageTitle";
import { getCategories } from "@/lib/api";
import { getTranslations } from "next-intl/server";

export const generateMetadata = pageTitle("categories");

const CategoriesPage = async () => {
  const [t, categories] = await Promise.all([getTranslations("shop.titles"), getCategories()]);
  return (
    <div className="container-shop py-10">
      <h1 className="sign mb-6 text-3xl sm:text-4xl">{t("categories")}</h1>
      <Directory categories={categories} />
    </div>
  );
};

export default CategoriesPage;
