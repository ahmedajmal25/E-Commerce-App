import CartDrawer from "@/components/cart/CartDrawer";
import Footer from "@/components/shell/Footer";
import Header from "@/components/shell/Header";
import Notices from "@/components/shell/Notices";
import OpeningSoon from "@/components/shell/OpeningSoon";
import ShopTheme from "@/components/store/ShopTheme";
import StoreProvider from "@/components/store/StoreProvider";
import { getCategories, getShop } from "@/lib/api";
import type { Metadata } from "next";
import { headers } from "next/headers";

export async function generateMetadata(): Promise<Metadata> {
  const [shop, incoming] = await Promise.all([getShop(), headers()]);
  const protocol = incoming.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  return {
    metadataBase: new URL(`${protocol}://${incoming.get("host")}`),
    title: { default: shop.name, template: `%s | ${shop.name}` },
    description: (shop.is_open && (shop.description || shop.tagline)) || undefined,
    openGraph: { siteName: shop.name, images: shop.logo || undefined },
    // Previews and closed shops have nothing for search engines yet.
    robots: shop.is_open && shop.is_published ? undefined : { index: false },
  };
}

export default async function ShopLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const shop = await getShop();
  if (!shop.is_open) return <OpeningSoon shop={shop} />;

  const categories = await getCategories();
  return (
    <div className="shop flex min-h-dvh flex-col">
      <ShopTheme accent={shop.accent} />
      <StoreProvider shop={shop}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">
          Skip to content
        </a>
        <Notices shop={shop} />
        <Header categories={categories} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <Footer shop={shop} categories={categories} />
        <CartDrawer />
      </StoreProvider>
    </div>
  );
}
