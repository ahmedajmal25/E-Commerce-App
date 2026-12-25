"use client";

import Button from "@/components/form/Button";
import { buttonStyles } from "@/components/form/buttonStyles";
import Message, { Loading } from "@/components/store/Message";
import { useStore } from "@/components/store/StoreProvider";
import type { Cart } from "@/lib/types";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** Shows its content once there's a cart with something in it. */
const CartGate = ({ children }: { children: (cart: Cart) => React.ReactNode }) => {
  const t = useTranslations("shop");
  const { cart, loadError, reload } = useStore();
  if (cart?.items.length) return children(cart);
  if (cart) {
    return (
      <Message title={t("cart.empty")}>
        <p className="text-lg">{t("cart.emptyText")}</p>
        <Link href="/products" className={buttonStyles()}>{t("common.seeAllProducts")}</Link>
      </Message>
    );
  }
  if (loadError) {
    return (
      <Message title={t("cart.failed")}>
        <Button onClick={reload}>{t("common.tryAgain")}</Button>
      </Message>
    );
  }
  return <Loading />;
};

export default CartGate;
