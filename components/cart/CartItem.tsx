"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useMoney } from "@/components/store/formats";
import Price from "@/components/store/Price";
import { UnitPrice } from "@/components/store/ProductPrice";
import ProductImage from "@/components/store/ProductImage";
import QuantityPicker from "@/components/store/QuantityPicker";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { Cart, CartLine } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";

interface Props {
  item: CartLine;
  problem: string;
  /** Called when following the link to the product, e.g. to close the drawer. */
  onNavigate?: () => void;
}

const CartItem = ({ item, problem, onNavigate }: Props) => {
  const t = useTranslations("shop");
  const money = useMoney();
  const { setCart } = useStore();
  const { busy, error, submit } = useSubmit();
  const { product, quantity } = item;

  const change = (method: "PATCH" | "DELETE", body?: { quantity: number }) =>
    submit(async () => setCart(await api<Cart>(`cart/items/${item.id}`, method, body)));

  return (
    <li className="flex gap-4 border-b border-line py-5">
      {product.image && (
        <span className="relative h-28 w-22 shrink-0 overflow-hidden rounded-shop max-[22rem]:w-16">
          <ProductImage src={product.image} alt="" icon={product.category.icon} />
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex justify-between gap-4">
          <div className="min-w-0">
            <Link href={`/products/${product.slug}`} onClick={onNavigate} className="font-medium break-words hover:underline">
              {product.name}
            </Link>
            {product.option && <p className="text-ink-soft">{product.option}</p>}
            <UnitPrice of={product.unit_price} />
          </div>
          <div className="shrink-0 text-right">
            <p className="font-semibold"><Price amount={item.subtotal} /></p>
            {quantity > 1 && <p className="text-sm text-ink-soft">{t("cart.each", { price: money(product.price) })}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <QuantityPicker
            value={quantity}
            max={product.stock}
            name={product.name}
            disabled={busy}
            onChange={(quantity) => change("PATCH", { quantity })}
          />
          <button
            onClick={() => change("DELETE")}
            disabled={busy}
            aria-label={t("common.removeNamed", { name: product.name })}
            className="link min-h-11 text-[0.9375rem] text-ink-soft"
          >
            {t("common.remove")}
          </button>
        </div>
        {problem && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-medium text-problem">{problem}</p>
            {product.stock > 0 && (
              <Button look="plain" disabled={busy} onClick={() => change("PATCH", { quantity: product.stock })}>
                {t("cart.changeTo", { count: product.stock })}
              </Button>
            )}
          </div>
        )}
        <FormError>{error}</FormError>
      </div>
    </li>
  );
};

export default CartItem;
