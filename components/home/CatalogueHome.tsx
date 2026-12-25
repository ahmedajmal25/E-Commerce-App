import { readListing } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import type { Shop } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import { STAGE } from "./Hero";
import ShopFacts from "./ShopFacts";

/** People come to a catalogue to look something up, so it starts right below a slim welcome. */
const CatalogueHome = async ({ shop }: { shop: Shop }) => {
  const t = await getTranslations("shop.common");
  return (
    <>
      <div className="container-shop pt-3 lg:pt-6">
        <div className={cn("grid items-end gap-x-16 gap-y-4 rounded-card p-6 sm:p-8 lg:grid-cols-[3fr_2fr] lg:p-10", STAGE)}>
          <h1 className={cn("sign text-3xl hyphens-auto lg:text-5xl", !shop.description && "lg:col-span-2")}>{shop.tagline || shop.name}</h1>
          {shop.description && <p className="line-clamp-4 leading-relaxed whitespace-pre-line wrap-anywhere">{shop.description}</p>}
        </div>
      </div>
      <ProductBrowser title={t("allProducts")} listing={readListing({})} below />
      <div className="container-shop mt-10"><ShopFacts shop={shop} /></div>
    </>
  );
};

export default CatalogueHome;
