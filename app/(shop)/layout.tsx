import CartDrawer from "@/components/cart/CartDrawer";
import ClosedShopFrame from "@/components/shell/ClosedShopFrame";
import Footer from "@/components/shell/Footer";
import Header from "@/components/shell/Header";
import Notices from "@/components/shell/Notices";
import OpeningSoon from "@/components/shell/OpeningSoon";
import ShopTheme from "@/components/store/ShopTheme";
import StoreProvider from "@/components/store/StoreProvider";
import ThemeTrial from "@/components/store/ThemeTrial";
import { getCategories, getShop, getTriedTheme } from "@/lib/api";
import { ROOT_DOMAIN } from "@/lib/root-domain";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { Suspense } from "react";

const KEPT = /^\/(orders|legal|withdraw|profile(\/details)?$|login|forgot-password|reset-password|confirm-email)(\/|$)/;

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
  if (!shop.is_open) {
    const path = (await headers()).get("x-pathname") ?? "";
    // Browsing and buying are closed; what follows a sale is not.
    if (!shop.service || !KEPT.test(path)) return <OpeningSoon shop={shop} />;
    return <ClosedShopFrame closed={shop} shop={shop.service}>{children}</ClosedShopFrame>;
  }

  const port = (await headers()).get("host")?.match(/:\d+$/)?.[0] ?? "";
  // The report form is on the main address, which the shop can't change.
  const reportUrl = `//${ROOT_DOMAIN}${port}/report?shop=${shop.slug}`;

  const [categories, triedTheme, t] = await Promise.all([
    getCategories(),
    getTriedTheme(),
    getTranslations("shop.shell"),
  ]);
  return (
    <div className="shop flex min-h-dvh flex-col">
      <ShopTheme accent={shop.accent} theme={shop.theme} />
      {triedTheme && <Suspense><ThemeTrial theme={triedTheme} /></Suspense>}
      <StoreProvider shop={shop}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">
          {t("skip")}
        </a>
        <Notices shop={shop} />
        <Header categories={categories} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <Footer shop={shop} categories={categories} reportUrl={reportUrl} />
        <CartDrawer />
      </StoreProvider>
    </div>
  );
}
