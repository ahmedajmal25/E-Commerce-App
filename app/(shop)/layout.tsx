import type { Metadata } from "next";
import { Ubuntu } from "next/font/google";
import NavBar from "@/components/navbar/NavBar";
import Footer from "@/components/footer/Footer";
import StoreProvider from "@/components/store/StoreProvider";
import Message from "@/components/store/Message";
import { getCategories, getShop } from "@/lib/api";

const ubuntu = Ubuntu({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const shop = await getShop();
  return {
    title: { default: shop.name, template: `%s | ${shop.name}` },
    description: shop.is_open ? shop.description : undefined,
  };
}

export default async function ShopLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const shop = await getShop();
  if (!shop.is_open) {
    return (
      <main className={ubuntu.className}>
        <Message title={`${shop.name} is opening soon.`} />
      </main>
    );
  }
  const categories = await getCategories();
  return (
    <div className={ubuntu.className}>
      <StoreProvider currency={shop.currency}>
        <NavBar shopName={shop.name} logo={shop.logo} />
        <main>{children}</main>
        <Footer shopName={shop.name} description={shop.description} categories={categories} />
      </StoreProvider>
    </div>
  );
}
