"use client";

import { useFormat } from "@/lib/platform/useFormat";
import { useTranslations } from "next-intl";
import type { ManagedCategory, ManagedProduct } from "@/lib/manage-types";
import { fullName } from "@/lib/platform/format";
import { download, request } from "@/lib/platform/request";
import { useFilters } from "@/lib/platform/useFilters";
import { useLoad } from "@/lib/platform/useLoad";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useShop } from "../ShopContext";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import PageHeader from "../ui/PageHeader";
import Pager from "../ui/Pager";
import SearchBox from "../ui/SearchBox";
import { Empty, LoadFailed, LoadingRows } from "../ui/States";
import Thumb from "../ui/Thumb";
import { useToaster } from "../ui/Toaster";
import DeleteProductDialog from "./DeleteProductDialog";
import StockInput from "./StockInput";

const ProductsPage = () => {
  const t = useTranslations("platform.products");
  const ti = useTranslations("platform.import");
  const { shop, may } = useShop();
  // Helpers only look. They change stock on the stock page.
  const manager = may("manager");
  const { say, sayError } = useToaster();
  const { query, status, category, page, setFilters } = useFilters();
  const params = new URLSearchParams({ query, status, category, page: String(page) });
  const { data, setData, error, loading, reload } = useLoad<Page<ManagedProduct>>(`manage/products?${params}`);
  const categories = useLoad<ManagedCategory[]>("manage/categories");
  const [deleting, setDeleting] = useState<ManagedProduct | null>(null);
  const search = useCallback((query: string) => setFilters({ query }), [setFilters]);

  const replace = (saved: ManagedProduct) =>
    setData((now) => now && { ...now, results: now.results.map((p) => (p.id === saved.id ? saved : p)) });

  const toggle = async (product: ManagedProduct) => {
    try {
      replace(
        await request<ManagedProduct>(`manage/products/${product.id}`, "PATCH", { is_active: !product.is_active })
      );
      say(t(product.is_active ? "isHidden" : "isBack", { name: fullName(product) }));
    } catch (error) {
      sayError(error);
    }
  };

  const isFiltered = Boolean(query || status || category);

  return (
    <>
      <PageHeader title={t("title")}>
        {manager && <>
        <Link href="/dashboard/products/import" className="btn btn-primary">{ti("fromList")}</Link>
        <Link href="/dashboard/products/new" className="btn btn-secondary">{t("add")}</Link>
        <Button variant="secondary" onClick={() => download("manage/export/products").catch(sayError)}>
          {t("csv")}
        </Button>
        <Link href="/dashboard/products/categories" className="btn btn-quiet">{t("categories")}</Link>
        </>}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label={t("search")} value={query} onSearch={search} />
        <select
          aria-label={t("category")}
          className="control w-auto! max-sm:min-w-0 max-sm:flex-1"
          value={category}
          onChange={(event) => setFilters({ category: event.target.value })}
        >
          <option value="">{t("allCategories")}</option>
          {categories.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select
          aria-label={t("show")}
          className="control w-auto! max-sm:min-w-0 max-sm:flex-1"
          value={status}
          onChange={(event) => setFilters({ status: event.target.value })}
        >
          <option value="">{t("all")}</option>
          <option value="low">{t("low")}</option>
          <option value="hidden">{t("hidden")}</option>
        </select>
      </div>

      {error ? (
        <LoadFailed error={error} onRetry={() => (page > 1 ? setFilters({ page: "" }) : reload())} />
      ) : (
        <div className={cn("panel transition-opacity", loading && data && "opacity-50")} aria-busy={loading}>
          {!data ? (
            <LoadingRows />
          ) : !data.count ? (
            isFiltered ? (
              <Empty
                title={t("noMatch")}
                action={
                  <Button variant="secondary" onClick={() => setFilters({ query: "", status: "", category: "" })}>
                    {t("showAll")}
                  </Button>
                }
              >
                {t("noMatchText")}
              </Empty>
            ) : (
              <Empty
                title={t("empty")}
                action={manager &&
                  <div className="flex flex-wrap gap-3">
                    <Link href="/dashboard/products/import" className="btn btn-primary">{ti("fromList")}</Link>
                    <Link href="/dashboard/products/new" className="btn btn-secondary">{t("byHand")}</Link>
                  </div>
                }
              >
                {t("emptyText")}
              </Empty>
            )
          ) : (
            <>
              <table className="table">
                <caption className="sr-only">{t("title")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t("product")}</th>
                    <th scope="col" className="max-lg:hidden">{t("category")}</th>
                    <th scope="col" className="num max-sm:hidden">{t("price")}</th>
                    <th scope="col" className="num">{t("stock")}</th>
                    {manager && <th scope="col" className="max-sm:hidden"><span className="sr-only">{t("actions")}</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Thumb src={product.picture} className={product.is_active ? undefined : "opacity-50"} />
                          <div className="min-w-0">
                            {manager ? (
                              <Link href={`/dashboard/products/${product.id}`} className="link [overflow-wrap:anywhere]">
                                {product.name}
                              </Link>
                            ) : (
                              <span className="font-semibold [overflow-wrap:anywhere]">{product.name}</span>
                            )}
                            {product.option && <span className="block text-(--muted-ink)">{product.option}</span>}
                            <span className="block sm:hidden"><Price product={product} currency={shop.currency} /></span>
                            {!product.is_active && <span className="mt-1 block"><Badge>{t("hidden")}</Badge></span>}
                          </div>
                        </div>
                      </td>
                      <td className="max-lg:hidden">{product.category_name}</td>
                      <td className="num max-sm:hidden"><Price product={product} currency={shop.currency} /></td>
                      {manager ? (
                        <td><div className="flex justify-end"><StockInput product={product} onSaved={replace} /></div></td>
                      ) : (
                        <td className="num">{product.stock}</td>
                      )}
                      {manager && <td className="max-sm:hidden">
                        <div className="flex justify-end">
                          <IconButton label={t(product.is_active ? "hideName" : "showName", { name: fullName(product) })} onClick={() => toggle(product)}>
                            {product.is_active ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
                          </IconButton>
                          <IconButton label={t("deleteName", { name: fullName(product) })} onClick={() => setDeleting(product)}>
                            <Trash2 aria-hidden className="size-5" />
                          </IconButton>
                        </div>
                      </td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager page={page} count={data.count} onPage={(next) => setFilters({ page: String(next) })} />
            </>
          )}
        </div>
      )}
      <DeleteProductDialog
        product={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          // The last one on a page leaves an empty page behind.
          if (data?.results.length === 1 && page > 1) setFilters({ page: String(page - 1) });
          else void reload();
        }}
      />
    </>
  );
};

const Price = ({ product, currency }: { product: ManagedProduct; currency: string }) => {
  const t = useTranslations("platform.products");
  const { money } = useFormat();
  return (
  <>
    {money(product.price, currency)}
    {product.compare_at_price && (
      <s className="block text-[0.9375rem] text-(--muted-ink)">
        <span className="sr-only">{t("before")}: </span>
        {money(product.compare_at_price, currency)}
      </s>
    )}
  </>
  );
};

const IconButton = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="btn btn-quiet size-11 p-0!">
    {children}
  </button>
);

export default ProductsPage;
