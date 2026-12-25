"use client";

import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import { useStore } from "@/components/store/StoreProvider";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** The way to checkout, or why there isn't one. */
const CheckoutLink = ({ hasProblems, onNavigate }: { hasProblems: boolean; onNavigate?: () => void }) => {
  const t = useTranslations("shop");
  const { shop } = useStore();
  if (!shop.payment_methods.length) {
    return <p className="font-medium">{t("common.notTakingOrders", { shop: shop.name })}</p>;
  }
  if (hasProblems) {
    return <p className="font-medium text-problem">{t("cart.fixFirst")}</p>;
  }
  return (
    <Link href="/checkout" onClick={onNavigate} className={cn(buttonStyles(), "min-h-12 w-full text-lg")}>
      {t("cart.checkOut")}
      <LinkProgress />
    </Link>
  );
};

export default CheckoutLink;
