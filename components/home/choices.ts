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

/** Hands out products once each, so a small shop doesn't look like it repeats itself. */
export function onceEach(shown: Product[]) {
  const ids = new Set(shown.map(({ id }) => id));
  return (products: Product[], limit = Infinity, atLeast = 0) => {
    const rest: Product[] = [];
    for (const product of products) {
      if (rest.length < limit && !ids.has(product.id) && !rest.some(({ id }) => id === product.id)) rest.push(product);
    }
    if (rest.length < atLeast) return []; // They stay available for the next list.
    rest.forEach(({ id }) => ids.add(id));
    return rest;
  };
}
