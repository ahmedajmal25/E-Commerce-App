"use client";

import { buttonStyles } from "@/components/form/buttonStyles";
import LinkProgress from "@/components/store/LinkProgress";
import { useStore } from "@/components/store/StoreProvider";
import { cn } from "@/lib/utils";
import Link from "next/link";

/** The way to checkout, or why there isn't one. */
const CheckoutLink = ({ hasProblems, onNavigate }: { hasProblems: boolean; onNavigate?: () => void }) => {
  const { shop } = useStore();
  if (!shop.payment_methods.length) {
    return <p className="font-medium">{shop.name} isn&apos;t taking orders right now. We&apos;ll keep your cart for you.</p>;
  }
  if (hasProblems) {
    return <p className="font-medium text-problem">Change or remove the items that aren&apos;t available to check out.</p>;
  }
  return (
    <Link href="/checkout" onClick={onNavigate} className={cn(buttonStyles(), "w-full text-lg")}>
      Check out
      <LinkProgress />
    </Link>
  );
};

export default CheckoutLink;
