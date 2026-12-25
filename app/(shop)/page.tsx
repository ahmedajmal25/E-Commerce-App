import { readListing } from "@/components/catalogue/listing";
import ProductBrowser from "@/components/catalogue/ProductBrowser";
import ShelfHome from "@/components/home/ShelfHome";
import ShowcaseHome from "@/components/home/ShowcaseHome";
import { getShop } from "@/lib/api";

const HomePage = async () => {
  const shop = await getShop();
  if (!shop.is_open) return null; // The layout says "opening soon".

  if (shop.theme === "showcase") return <ShowcaseHome shop={shop} />;
  if (shop.theme === "shelf") return <ShelfHome shop={shop} />;
  // A catalogue opens on its first page.
  return <ProductBrowser title={shop.tagline || "All products"} intro={shop.description} listing={readListing({})} />;
};

export default HomePage;
