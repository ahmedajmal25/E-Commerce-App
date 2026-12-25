import type { Category, Product } from "@/lib/types";
import CategoryTiles from "./CategoryTiles";

interface Props {
  categories: Category[];
  /** Each category shows the photo of the first of these that belongs to it. */
  products?: Product[];
  /** In a single row, which scrolls sideways on phones. */
  row?: boolean;
}

/** The categories, each with a photo of something in it. */
const Directory = ({ categories, products = [], row }: Props) => (
  <CategoryTiles
    row={row}
    tiles={categories.map(({ slug, name, icon }) => ({
      slug, name, icon,
      image: products.find(({ category, image }) => image && category.slug === slug)?.image,
    }))}
  />
);

export default Directory;
