import type { Product } from "@/lib/types";
import Link from "next/link";
import ProductGrid from "./ProductGrid";

interface Props {
  title: string;
  products: Product[];
  more?: { href: string; label: string };
}

const ProductSection = ({ title, products, more }: Props) =>
  products.length > 0 && (
    <section className="container-shop mt-20">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="sign text-2xl sm:text-3xl">{title}</h2>
        {more && <Link href={more.href} className="link font-medium">{more.label}</Link>}
      </div>
      <ProductGrid products={products} />
    </section>
  );

export default ProductSection;
