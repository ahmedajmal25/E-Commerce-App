"use client";

import { useStore } from "@/components/store/StoreProvider";
import { errorMessage } from "@/lib/client";
import type { ProductDetail } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Button from "../uiComponents/Button";

const ProductActions = ({ product }: { product: ProductDetail }) => {
  const { user, wishlist, addToCart, toggleWishlist } = useStore();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const wished = wishlist?.some(({ id }) => id === product.id);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(done);
    } catch (error) {
      setMessage(errorMessage(error));
    }
    setBusy(false);
  };

  const handleWishlist = () => {
    if (user === null) return router.push(`/login?next=/products/${product.slug}`);
    run(() => toggleWishlist({ ...product, rating: null }), "");
  };

  return (
    <div>
      <div className="flex py-3 items-center gap-4 flex-wrap">
        <Button
          className="default-btn"
          disabled={busy || product.stock === 0}
          onClick={() => run(() => addToCart(product.id), "Added to your cart.")}
        >
          {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
        </Button>

        <Button className="wish-btn" disabled={busy || user === undefined} onClick={handleWishlist}>
          {wished ? "Remove from Wishlist" : "Add to Wishlist"}
        </Button>
      </div>
      <p role="status" className="text-sm text-gray-700 min-h-5">{message}</p>
    </div>
  );
};

export default ProductActions;
