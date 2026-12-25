"use client";

import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import type { ProductDetail } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

const SaveButton = ({ product }: { product: ProductDetail }) => {
  const t = useTranslations("shop");
  const { user, wishlist, toggleWishlist } = useStore();
  const { busy, error, submit } = useSubmit();
  const router = useRouter();
  const saved = wishlist?.some(({ id }) => id === product.id) ?? false;

  const handleClick = () => {
    if (!user) return router.push(`/login?next=/products/${product.slug}`);
    submit(() => toggleWishlist({ ...product, rating: null }));
  };

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={busy || user === undefined}
        className="flex h-11 items-center gap-1.5 text-sm text-ink-soft hover:underline"
      >
        <Heart className={cn("size-4", saved && "fill-brand stroke-brand-edge")} aria-hidden />
        {saved ? t("product.unsave") : t("product.save")}
      </button>
      <FormError>{error}</FormError>
    </div>
  );
};

export default SaveButton;
