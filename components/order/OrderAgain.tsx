"use client";

import Button from "@/components/form/Button";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { api } from "@/lib/client";
import type { Reorder } from "@/lib/types";
import { useTranslations } from "next-intl";
import { useState } from "react";

const OrderAgain = ({ number }: { number: string }) => {
  const t = useTranslations("shop.order");
  const tp = useTranslations("shop.product");
  const { shop, setCart, setCartOpen } = useStore();
  const { busy, error, submit } = useSubmit();
  const [skipped, setSkipped] = useState<string[]>([]);
  if (!shop.payment_methods.length) return null;

  const handleClick = () =>
    submit(async () => {
      const { cart, skipped } = await api<Reorder>(`orders/${number}/reorder`, "POST");
      setCart(cart);
      setSkipped(skipped);
      // If something is missing, let them read about it first.
      setCartOpen(!skipped.length);
    });

  return (
    <div className="mt-5 space-y-3">
      <Button look="plain" onClick={handleClick} disabled={busy}>{busy ? tp("adding") : t("again")}</Button>
      {skipped.length > 0 && (
        <div role="status">
          <p>{t("skipped")}</p>
          <ul className="my-2 list-disc pl-5 font-medium">
            {skipped.map((name) => <li key={name}>{name}</li>)}
          </ul>
          <button className="link" onClick={() => setCartOpen(true)}>{t("seeCart")}</button>
        </div>
      )}
      <FormError>{error}</FormError>
    </div>
  );
};

export default OrderAgain;
