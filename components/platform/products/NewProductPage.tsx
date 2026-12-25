"use client";

import { useTranslations } from "next-intl";
import type { ManagedProduct } from "@/lib/manage-types";
import { useLoad } from "@/lib/platform/useLoad";
import { useRouter } from "next/navigation";
import { useShop } from "../ShopContext";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";
import ProductForm from "./ProductForm";

/** `optionOf` is the id of the product that gets another size, color, etc. */
const NewProductPage = ({ optionOf }: { optionOf?: string }) =>
  optionOf ? <NewOption id={optionOf} /> : <NewProduct />;

const NewOption = ({ id }: { id: string }) => {
  const { data, error, reload } = useLoad<ManagedProduct>(`manage/products/${id}`);
  if (error) return <LoadFailed error={error} onRetry={reload} />;
  if (!data) return <div className="panel"><LoadingRows /></div>;
  return <NewProduct source={data} />;
};

const NewProduct = ({ source }: { source?: ManagedProduct }) => {
  const t = useTranslations("platform.products");
  const router = useRouter();
  const { shop } = useShop();
  const { say } = useToaster();
  return (
    <div className="max-w-2xl">
      <PageHeader
        title={source ? t("optionOf", { name: source.name }) : t("addTitle")}
        back={source ? { href: `/dashboard/products/${source.id}`, label: source.name } : { href: "/dashboard/products", label: t("title") }}
      />
      <div className="panel p-5 sm:p-7">
        <ProductForm
          currency={shop.currency}
          optionOf={source}
          submitLabel={source ? t("addOptionShort") : t("add")}
          onSaved={(product) => {
            say(t("added", { name: product.name }));
            // Straight to its page, where more options can be added.
            router.push(`/dashboard/products/${product.id}`);
          }}
        />
      </div>
    </div>
  );
};

export default NewProductPage;
