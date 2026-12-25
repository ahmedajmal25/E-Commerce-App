import ProductSection from "@/components/catalogue/ProductSection";
import BuyBox from "@/components/product/BuyBox";
import OptionPicker from "@/components/product/OptionPicker";
import ProductData from "@/components/product/ProductData";
import Reviews from "@/components/product/Reviews";
import DeliveryCost from "@/components/store/DeliveryCost";
import ProductImage from "@/components/store/ProductImage";
import ProductPrice from "@/components/store/ProductPrice";
import Stars from "@/components/store/Stars";
import { getProduct, getProducts, getShop } from "@/lib/api";
import type { Metadata } from "next";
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
  const [product, shop] = await Promise.all([getProduct((await params).slug), getShop()]);
  if (!shop.is_open) return null;
  const { name, category, rating, description } = product;

  return (
    <>
      <ProductData product={product} shop={shop} />
      <div className="container-shop pt-6">
        <nav aria-label="Breadcrumb" className="mb-5">
          <Link href={`/categories/${category.slug}`} className="link inline-block py-1">{category.name}</Link>
        </nav>

        <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
          <div className="relative aspect-square overflow-hidden rounded-[4px] max-lg:max-h-[70vh] max-lg:w-full lg:sticky lg:top-6">
            <ProductImage
              key={product.image}
              src={product.image}
              alt={name}
              icon={category.icon}
              sizes="(min-width: 1024px) 50vw, 100vw"
              priority
            />
          </div>

          <div className="flex min-w-0 flex-col gap-7">
            <div className="space-y-3">
              <h1 className="sign text-3xl sm:text-4xl">{name}</h1>
              {rating.count > 0 && (
                <a href="#reviews" className="flex w-fit items-center gap-2 hover:underline">
                  <Stars rating={rating.average} />
                  {rating.average.toFixed(1)} from {rating.count} {rating.count === 1 ? "review" : "reviews"}
                </a>
              )}
              <p className="text-2xl"><ProductPrice product={product} /></p>
            </div>

            {product.options.length > 0 && <OptionPicker product={product} />}
            <BuyBox key={product.id} product={product} />

            {description && <p className="max-w-prose text-lg whitespace-pre-line">{description}</p>}

            <dl className="divide-y divide-line border-y border-line [&_dd]:mt-1 [&_dt]:font-semibold [&>div]:py-4">
              <div>
                <dt>Delivery</dt>
                <dd><DeliveryCost shop={shop} /></dd>
              </div>
              {shop.returns_policy && (
                <div>
                  <dt>Returns</dt>
                  <dd className="max-w-prose whitespace-pre-line">{shop.returns_policy}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      <Reviews slug={product.slug} rating={rating} />
      <Suspense>
        <Related category={category.slug} exclude={product.slug} name={category.name} />
      </Suspense>
    </>
  );
};

const Related = async ({ category, exclude, name }: { category: string; exclude: string; name: string }) => {
  const { results } = await getProducts({ category, exclude, page_size: 4 });
  return (
    <ProductSection
      title={`More in ${name}`}
      products={results}
      more={{ href: `/categories/${category}`, label: "See them all" }}
    />
  );
};

export default ProductPage;
