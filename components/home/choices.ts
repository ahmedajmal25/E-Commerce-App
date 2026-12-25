import type { Product } from "@/lib/types";

/** What's for sale comes first, in the order it came in. */
const forSaleFirst = (products: Product[]) =>
  [...products].sort((a, b) => Number(b.stock > 0 || !!b.group) - Number(a.stock > 0 || !!a.group));

/** Products worth putting on display: they need a photo for that. */
export function pickDisplay(products: Product[], size: number) {
  const seen = new Set<number>();
  return forSaleFirst(
    products.filter(({ id, image }) => image && !seen.has(id) && seen.add(id))
  ).slice(0, size);
}

/** How many of these fill whole rows of the grid: of six, or of four when there aren't six. */
export function inWholeRows(count: number) {
  const row = count < 6 ? 4 : 6;
  return count - (count % row);
}

/** Hands out products once each, so a small shop doesn't look like it repeats itself.
    With `whole`, only as many as it allows; what's left over stays available for the next list. */
export function onceEach(shown: Product[], whole = (count: number) => count) {
  const ids = new Set(shown.map(({ id }) => id));
  return (products: Product[], limit: number) => {
    const rest = products.filter(({ id }, index) => !ids.has(id) && products.findIndex((other) => other.id === id) === index);
    const count = Math.min(whole(rest.length), limit);
    return rest.slice(0, count).map((product) => {
      ids.add(product.id);
      return product;
    });
  };
}
