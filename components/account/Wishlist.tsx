"use client";

import ProductGrid from "@/components/catalogue/ProductGrid";
import { buttonStyles } from "@/components/form/buttonStyles";
import FormError from "@/components/form/FormError";
import { useSubmit } from "@/components/form/useSubmit";
import { useStore } from "@/components/store/StoreProvider";
import { useTranslations } from "next-intl";
import Link from "next/link";

const Wishlist = () => {
  const t = useTranslations("shop");
  const { wishlist = [], toggleWishlist } = useStore();
  const { busy, error, submit } = useSubmit();
  return wishlist.length ? (
    <>
      <FormError>{error}</FormError>
      <ProductGrid
        products={wishlist}
        action={(product) => (
          <button
            className="link self-start py-2"
            disabled={busy}
            aria-label={t("common.removeNamed", { name: product.name })}
            onClick={() => submit(() => toggleWishlist(product))}
          >
            {t("common.remove")}
          </button>
        )}
      />
    </>
  ) : (
    <div className="flex flex-col items-start gap-4">
      <p>{t("account.wishlistEmpty")}</p>
      <Link href="/products" className={buttonStyles()}>{t("common.seeAllProducts")}</Link>
    </div>
  );
};

export default Wishlist;
