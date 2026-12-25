"use client";

import { useTranslations } from "next-intl";
import type { ManagedCategory, ManagedProduct } from "@/lib/manage-types";
import { fullName, money } from "@/lib/platform/format";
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
  const t = useTranslations("platform.import");
  const { shop } = useShop();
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
      say(product.is_active ? `${fullName(product)} is hidden` : `${fullName(product)} is back in the shop`);
    } catch (error) {
      sayError(error);
    }
  };

  const isFiltered = Boolean(query || status || category);

  return (
    <>
      <PageHeader title="Products">
        <Link href="/dashboard/products/import" className="btn btn-primary">{t("fromList")}</Link>
        <Link href="/dashboard/products/new" className="btn btn-secondary">Add product</Link>
        <Button variant="secondary" onClick={() => download("manage/export/products").catch(sayError)}>
          Download as CSV
        </Button>
        <Link href="/dashboard/products/categories" className="btn btn-quiet">Categories</Link>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label="Search by name, option or SKU" value={query} onSearch={search} />
        <select
          aria-label="Category"
          className="control w-auto! max-sm:min-w-0 max-sm:flex-1"
          value={category}
          onChange={(event) => setFilters({ category: event.target.value })}
        >
          <option value="">All categories</option>
          {categories.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select
          aria-label="Show"
          className="control w-auto! max-sm:min-w-0 max-sm:flex-1"
          value={status}
          onChange={(event) => setFilters({ status: event.target.value })}
        >
          <option value="">All products</option>
          <option value="low">Running low</option>
          <option value="hidden">Hidden</option>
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
                title="No products match"
                action={
                  <Button variant="secondary" onClick={() => setFilters({ query: "", status: "", category: "" })}>
                    Show all products
                  </Button>
                }
              >
                Try a different search or filter.
              </Empty>
            ) : (
              <Empty
                title="The shelves are empty"
                action={
                  <div className="flex flex-wrap gap-3">
                    <Link href="/dashboard/products/import" className="btn btn-primary">{t("fromList")}</Link>
                    <Link href="/dashboard/products/new" className="btn btn-secondary">Add one by hand</Link>
                  </div>
                }
              >
                Upload a spreadsheet to add many products at once, or start with one.
              </Empty>
            )
          ) : (
            <>
              <table className="table">
                <caption className="sr-only">Products</caption>
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col" className="max-lg:hidden">Category</th>
                    <th scope="col" className="num max-sm:hidden">Price</th>
                    <th scope="col" className="num">Stock</th>
                    <th scope="col" className="max-sm:hidden"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Thumb src={product.picture} className={product.is_active ? undefined : "opacity-50"} />
                          <div className="min-w-0">
                            <Link href={`/dashboard/products/${product.id}`} className="link [overflow-wrap:anywhere]">
                              {product.name}
                            </Link>
                            {product.option && <span className="block text-(--muted-ink)">{product.option}</span>}
                            <span className="block sm:hidden"><Price product={product} currency={shop.currency} /></span>
                            {!product.is_active && <span className="mt-1 block"><Badge>Hidden</Badge></span>}
                          </div>
                        </div>
                      </td>
                      <td className="max-lg:hidden">{product.category_name}</td>
                      <td className="num max-sm:hidden"><Price product={product} currency={shop.currency} /></td>
                      <td><div className="flex justify-end"><StockInput product={product} onSaved={replace} /></div></td>
                      <td className="max-sm:hidden">
                        <div className="flex justify-end">
                          <IconButton label={product.is_active ? `Hide ${fullName(product)}` : `Show ${fullName(product)}`} onClick={() => toggle(product)}>
                            {product.is_active ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
                          </IconButton>
                          <IconButton label={`Delete ${fullName(product)}`} onClick={() => setDeleting(product)}>
                            <Trash2 aria-hidden className="size-5" />
                          </IconButton>
                        </div>
                      </td>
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

const Price = ({ product, currency }: { product: ManagedProduct; currency: string }) => (
  <>
    {money(product.price, currency)}
    {product.compare_at_price && (
      <s className="block text-[0.9375rem] text-(--muted-ink)">
        <span className="sr-only">Before the sale: </span>
        {money(product.compare_at_price, currency)}
      </s>
    )}
  </>
);

const IconButton = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="btn btn-quiet size-11 p-0!">
    {children}
  </button>
);

export default ProductsPage;
