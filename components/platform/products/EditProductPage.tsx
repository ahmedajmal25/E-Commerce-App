"use client";

import { useTranslations } from "next-intl";
import type { ManagedProduct } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
import { useFormat } from "@/lib/platform/useFormat";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShop } from "../ShopContext";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import { LoadFailed, LoadingRows } from "../ui/States";
import { useToaster } from "../ui/Toaster";
import DeleteProductDialog from "./DeleteProductDialog";
import ProductForm from "./ProductForm";

const EditProductPage = ({ id }: { id: string }) => {
  const t = useTranslations("platform.products");
  const router = useRouter();
  const BACK = { href: "/dashboard/products", label: t("title") };
  const { shop } = useShop();
  const { say } = useToaster();
  const { data: product, setData, error, reload } = useLoad<ManagedProduct>(`manage/products/${id}`);
  const [deleting, setDeleting] = useState(false);

  if (!product) {
    return (
      <>
        <PageHeader title={t("product")} back={BACK} />
        {error ? <LoadFailed error={error} onRetry={reload} /> : <div className="panel"><LoadingRows /></div>}
      </>
    );
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title={fullName(product)} back={BACK}>
        {shop.is_published && product.is_active && (
          <a href={`${shop.url}/products/${product.slug}`} target="_blank" rel="noreferrer" className="btn btn-secondary">
            {t("seeInShop")}
          </a>
        )}
      </PageHeader>
      <div className="panel p-5 sm:p-7">
        <ProductForm
          currency={shop.currency}
          product={product}
          submitLabel={t("saveChanges")}
          onSaved={(saved) => {
            setData(saved);
            say(t("changesSaved"));
          }}
        >
          <Options product={product} currency={shop.currency} />
        </ProductForm>
      </div>
      <Button variant="quiet" className="mt-4 text-(--tomato)" onClick={() => setDeleting(true)}>
        {t("deleteThis")}
      </Button>
      <DeleteProductDialog
        product={deleting ? product : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => router.push("/dashboard/products")}
      />
    </div>
  );
};

const Options = ({ product, currency }: { product: ManagedProduct; currency: string }) => {
  const t = useTranslations("platform.products");
  const { money } = useFormat();
  // The API can't list a group, but options almost always share their name.
  const params = new URLSearchParams({ query: product.name });
  const { data } = useLoad<Page<ManagedProduct>>(`manage/products?${params}`);
  const others = product.group
    ? (data?.results.filter(({ id, group }) => group === product.group && id !== product.id) ?? [])
    : [];

  return (
    <section>
      <h2 className="display text-3xl">{t("options")}</h2>
      <p className="mt-2 text-(--muted-ink)">
        {product.group ? t("grouped") : t("ungrouped")}
      </p>
      {others.length > 0 && (
        <ul className="mt-3 divide-y divide-(--line) border-y border-(--line)">
          {others.map((other) => (
            <li key={other.id} className="flex items-center justify-between gap-4 py-2.5">
              <Link href={`/dashboard/products/${other.id}`} className="link">{other.option}</Link>
              <span className="tabular-nums">{t("priceStock", { price: money(other.price, currency), stock: other.stock })}</span>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/dashboard/products/new?option_of=${product.id}`} className="btn btn-secondary mt-4">
        {t("addOption")}
      </Link>
    </section>
  );
};

export default EditProductPage;
