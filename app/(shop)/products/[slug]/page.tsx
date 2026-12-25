import { listingHref } from "@/components/catalogue/listing";
import ProductSection from "@/components/catalogue/ProductSection";
import { inWholeRows } from "@/components/home/choices";
import { PRODUCT_LAYOUTS } from "@/components/product/layouts";
import ProductData from "@/components/product/ProductData";
import Reviews from "@/components/product/Reviews";
import { getCategories, getProduct, getProducts, getShop } from "@/lib/api";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, option, description, image, slug } = await getProduct((await params).slug);
  const title = option ? `${name}, ${option}` : name;
  const summary = description.slice(0, 160) || undefined;
  return {
    title,
    description: summary,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title, description: summary, url: `/products/${slug}`, images: image || undefined },
  };
}

const ProductPage = async ({ params }: Props) => {
  const { slug } = await params;
  const [product, shop, categories] = await Promise.all([getProduct(slug), getShop(), getCategories()]);
  if (!shop.is_open) return null;
  const t = await getTranslations("shop.product");
  const { category, rating } = product;
  const Layout = PRODUCT_LAYOUTS[shop.theme];
  // A lone category holds everything, so naming it tells nobody anything.
  const hasCategories = categories.length > 1;

  return (
    <>
      <ProductData product={product} shop={shop} />
      <Layout
        product={product}
        shop={shop}
        breadcrumb={
          hasCategories && (
            <nav aria-label={t("breadcrumb")} className="mb-3">
              <Link href={`/categories/${category.slug}`} className="inline-block py-1 font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline">{category.name}</Link>
            </nav>
          )
        }
      />
      <Reviews slug={product.slug} rating={rating} />
      <Suspense>
        <Related
          title={hasCategories ? t("moreIn", { category: category.name }) : t("more")}
          category={category.slug}
          exclude={product.slug}
        />
      </Suspense>
    </>
  );
};

const Related = async ({ title, category, exclude }: { title: string; category: string; exclude: string }) => {
  const [t, { results }] = await Promise.all([
    getTranslations("shop.product"),
    getProducts({ category, exclude, page_size: 6 }),
  ]);
  return (
    <ProductSection
      title={title}
      products={results.slice(0, inWholeRows(results.length) || results.length)}
      more={{ href: listingHref({ category }), label: t("seeThemAll") }}
    />
  );
};

export default ProductPage;
