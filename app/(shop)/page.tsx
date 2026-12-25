import CatalogueHome from "@/components/home/CatalogueHome";
import ShelfHome from "@/components/home/ShelfHome";
import ShowcaseHome from "@/components/home/ShowcaseHome";
import { getShop } from "@/lib/api";

// ?theme= and the like are the same page to a search engine.
export const metadata = { alternates: { canonical: "/" } };

const HomePage = async () => {
  const shop = await getShop();
  if (!shop.is_open) return null; // The layout says "opening soon".

  if (shop.theme === "showcase") return <ShowcaseHome shop={shop} />;
  if (shop.theme === "shelf") return <ShelfHome shop={shop} />;
  return <CatalogueHome shop={shop} />;
};

export default HomePage;
