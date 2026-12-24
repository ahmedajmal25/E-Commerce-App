import ProductSection from "@/components/home/ProductSection";
import ProductInfo from "@/components/productDetail/ProductInfo";
import RatingProgressBar from "@/components/productDetail/RatingProgressBar";
import ReviewCardContainer from "@/components/productDetail/ReviewCardContainer";
import Stars from "@/components/store/Stars";
import { getProduct, getProducts } from "@/lib/api";
import React from "react";

const LABELS = { 5: "Excellent", 4: "Very Good", 3: "Good", 2: "Fair", 1: "Poor" };

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { name, description } = await getProduct((await params).slug);
  return { title: name, description: description.slice(0, 160) };
}

const ProductPage = async ({ params }: Props) => {
  const product = await getProduct((await params).slug);
  const { rating } = product;
  const related = await getProducts({
    category: product.category.slug,
    exclude: product.slug,
    page_size: 4,
  });

  return (
    <>
      <ProductInfo product={product} />

      <div className="main-max-width padding-x mx-auto">
        <h2 className="font-semibold text-xl text-center my-6 text-gray-800">
          Customer Reviews
        </h2>

        <div className="w-full flex py-6 gap-6 flex-wrap items-center justify-between max-md:justify-center">
          <div className="w-[250px] h-[250px] bg-gray-100 rounded-lg px-4 py-6 flex flex-col gap-3 items-center justify-center shadow-lg">
            <p className="text-5xl font-bold text-gray-800">
              {rating.count ? rating.average.toFixed(1) : "–"}
            </p>
            <small className="text-gray-600 text-sm">
              {rating.count
                ? `from ${rating.count} review${rating.count === 1 ? "" : "s"}`
                : "No reviews yet"}
            </small>
            <Stars rating={rating.average} />
          </div>

          <div className="flex flex-col gap-6 w-[700px] max-md:w-full">
            {([5, 4, 3, 2, 1] as const).map((star) => (
              <RatingProgressBar
                key={star}
                rating={LABELS[star]}
                numRating={rating.breakdown[star]}
                total={rating.count}
              />
            ))}
          </div>
        </div>
      </div>

      <ReviewCardContainer slug={product.slug} />
      <ProductSection title="Products from the same category" products={related.results} />
    </>
  );
};

export default ProductPage;
