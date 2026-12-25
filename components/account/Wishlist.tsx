"use client";

import ProductGrid from "@/components/catalogue/ProductGrid";
import { buttonStyles } from "@/components/form/buttonStyles";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import Link from "next/link";

const Wishlist = () => {
  const { wishlist = [], toggleWishlist } = useStore();
  const { busy, error, submit } = useSubmit();
  return wishlist.length ? (
    <>
      <FormError>{error}</FormError>
      <ProductGrid
        products={wishlist}
        action={(product) => (
          <button
            className="link py-2"
            disabled={busy}
            aria-label={`Remove ${product.name}`}
            onClick={() => submit(() => toggleWishlist(product))}
          >
            Remove
          </button>
        )}
      />
    </>
  ) : (
    <div className="flex flex-col items-start gap-4">
      <p>Nothing saved yet. Use “Save to wishlist” on a product to keep it here.</p>
      <Link href="/products" className={buttonStyles()}>See all products</Link>
    </div>
  );
};

export default Wishlist;
