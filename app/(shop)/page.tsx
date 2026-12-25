import { readListing } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import ShelfHome from "@/components/home/ShelfHome";
import ShowcaseHome from "@/components/home/ShowcaseHome";
import { getShop } from "@/lib/api";
import { getTranslations } from "next-intl/server";

// ?theme= and the like are the same page to a search engine.
export const metadata = { alternates: { canonical: "/" } };

const HomePage = async () => {
  const shop = await getShop();
  if (!shop.is_open) return null; // The layout says "opening soon".

  if (shop.theme === "showcase") return <ShowcaseHome shop={shop} />;
  if (shop.theme === "shelf") return <ShelfHome shop={shop} />;
  const t = await getTranslations("shop.common");
  // A catalogue opens on its first page.
  return <ProductBrowser title={shop.tagline || t("allProducts")} intro={shop.description} listing={readListing({})} />;
};

export default HomePage;
