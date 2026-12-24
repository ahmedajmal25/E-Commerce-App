import ProductBrowser from "@/components/category/ProductBrowser";
import { getCategories, getProducts, pageNumber } from "@/lib/api";

export const metadata = { title: "Products" };

interface Props {
  searchParams: Promise<{ query?: string | string[]; page?: string | string[] }>;
}

const ProductsPage = async ({ searchParams }: Props) => {
  const params = await searchParams;
  const query = [params.query ?? ""].flat()[0].trim();
  const page = pageNumber(params.page);
  const [categories, products] = await Promise.all([getCategories(), getProducts({ query, page })]);

  return (
    <ProductBrowser
      title={query ? `Results for “${query}”` : "All Products"}
      path="/products"
      {...{ categories, products, page, query }}
    />
  );
};

export default ProductsPage;
