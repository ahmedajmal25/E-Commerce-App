import ProductCard from "@/components/home/ProductCard";
import Pagination from "@/components/store/Pagination";
import type { Category, Page, Product } from "@/lib/types";
import CategoryBtn from "./CategoryBtn";

interface Props {
  title: string;
  categories: Category[];
  products: Page<Product>;
  path: string;
  page: number;
  activeCategory?: string;
  query?: string;
}

/** Shared by the "all products", search and category pages. */
const ProductBrowser = ({ title, categories, products, path, page, activeCategory, query }: Props) => (
  <div className="main-max-width mx-auto padding-x py-9">
    <h1 className="font-semibold text-xl text-center">{title}</h1>

    <div className="flex-center flex-wrap my-6 gap-4">
      {categories.map((category) => (
        <CategoryBtn key={category.id} category={category} active={category.slug === activeCategory} />
      ))}
    </div>

    {products.results.length ? (
      <div className="flex justify-center flex-wrap my-6 gap-4">
        {products.results.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    ) : (
      <p className="text-center text-gray-600 py-16">No products found.</p>
    )}
    <Pagination path={path} page={page} count={products.count} query={query} />
  </div>
);

export default ProductBrowser;
