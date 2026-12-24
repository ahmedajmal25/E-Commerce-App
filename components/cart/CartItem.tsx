"use client";

import Price from "@/components/store/Price";
import ProductImage from "@/components/store/ProductImage";
import { useStore } from "@/components/store/StoreProvider";
import { api, errorMessage } from "@/lib/client";
import type { Cart, CartLine } from "@/lib/types";
import { Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";

const CartItem = ({ item }: { item: CartLine }) => {
  const { setCart } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { product, quantity } = item;

  const change = async (method: "PATCH" | "DELETE", body?: { quantity: number }) => {
    setBusy(true);
    setError("");
    try {
      setCart(await api<Cart>(`cart/items/${item.id}`, method, body));
    } catch (error) {
      setError(errorMessage(error));
    }
    setBusy(false);
  };

  return (
    <div className="border-b last:border-0 border-gray-200 py-4">
      <div className="flex items-center justify-between gap-6 w-full flex-wrap">
        <div className="relative overflow-hidden w-[70px] h-[70px] rounded-lg border border-gray-200">
          <ProductImage src={product.image} alt="" icon={product.category.icon} />
        </div>

        <div className="flex-1 min-w-[120px]">
          <Link href={`/products/${product.slug}`} className="font-semibold text-gray-800 hover:underline">
            {product.name}
          </Link>
          <p className="text-gray-600 text-sm mt-1"><Price amount={product.price} /></p>
        </div>

        <div className="flex items-center justify-center gap-2 bg-gray-100 px-2 py-1 rounded-md">
          <button
            aria-label={`Remove one ${product.name}`}
            disabled={busy || quantity <= 1}
            onClick={() => change("PATCH", { quantity: quantity - 1 })}
            className="p-2 rounded-md bg-white border cursor-pointer hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Minus className="w-5 h-5 text-gray-700" />
          </button>

          <div className="w-[50px] h-[40px] flex items-center justify-center font-medium bg-white border border-gray-300 rounded-md shadow-sm">
            {quantity}
          </div>

          <button
            aria-label={`Add one ${product.name}`}
            disabled={busy || quantity >= product.stock}
            onClick={() => change("PATCH", { quantity: quantity + 1 })}
            className="p-2 rounded-md bg-white border cursor-pointer hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-5 h-5 text-gray-700" />
          </button>
        </div>

        <p className="text-lg font-semibold text-gray-800"><Price amount={item.subtotal} /></p>

        <button
          aria-label={`Remove ${product.name} from cart`}
          disabled={busy}
          onClick={() => change("DELETE")}
          className="p-2 rounded-md bg-red-50 hover:bg-red-100 transition text-red-500 border border-red-300 cursor-pointer disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {!item.available && (
        <p className="text-sm text-red-600 mt-2">
          {product.stock ? `Only ${product.stock} left in stock.` : "No longer available."}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}
    </div>
  );
};

export default CartItem;
