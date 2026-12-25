"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import QuantityPicker from "@/components/store/QuantityPicker";
import { useStore } from "@/components/store/StoreProvider";
import type { ProductDetail } from "@/lib/types";
import Link from "next/link";
import { useState } from "react";
import SaveButton from "./SaveButton";
import ShareButton from "./ShareButton";
import StockAlertForm from "./StockAlertForm";

const LOW_STOCK = 5;

const BuyBox = ({ product }: { product: ProductDetail }) => {
  const { shop, cart } = useStore();
  const inCart = cart?.items.find((item) => item.product.id === product.id)?.quantity ?? 0;
  const { stock } = product;

  return (
    <div className="space-y-4">
      {stock > 0 && (
        <p className={stock <= LOW_STOCK ? "font-semibold" : ""}>
          {stock <= LOW_STOCK ? `Only ${stock} left in stock` : "In stock"}
        </p>
      )}
      {stock === 0 ? (
        <StockAlertForm slug={product.slug} />
      ) : !shop.payment_methods.length ? (
        <>
          <Button disabled className="w-full sm:w-64">Add to cart</Button>
          <p>
            {shop.is_published
              ? "This shop isn't taking orders right now."
              : "Shoppers can order this once you publish your shop."}
          </p>
        </>
      ) : inCart >= stock ? (
        <p>
          You have {stock === 1 ? "the last one" : `all ${stock}`} in{" "}
          <Link href="/cart" className="link">your cart</Link>.
        </p>
      ) : (
        <AddToCart product={product} max={stock - inCart} />
      )}
      <div className="flex flex-wrap gap-x-6">
        <SaveButton product={product} />
        <ShareButton name={product.name} />
      </div>
    </div>
  );
};

const AddToCart = ({ product, max }: { product: ProductDetail; max: number }) => {
  const { addToCart } = useStore();
  const { busy, error, submit } = useSubmit();
  const [wanted, setWanted] = useState(1);
  const quantity = Math.min(wanted, max);

  const add = async () => {
    if (await submit(() => addToCart(product.id, quantity))) setWanted(1);
  };

  return (
    <>
      <div className="flex gap-3">
        <QuantityPicker value={quantity} max={max} name={product.name} disabled={busy} onChange={setWanted} />
        <Button onClick={add} disabled={busy} className="flex-1 text-lg sm:max-w-72">
          {busy ? "Adding…" : "Add to cart"}
        </Button>
      </div>
      <FormError>{error}</FormError>
    </>
  );
};

export default BuyBox;
