import type { Metadata } from "next";
import { Ubuntu } from "next/font/google";
import "./globals.css";
import NavBar from "@/components/navbar/NavBar";
import Footer from "@/components/footer/Footer";
import StoreProvider from "@/components/store/StoreProvider";
import { getCategories, getShop } from "@/lib/api";

const ubuntu = Ubuntu({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { name, description } = await getShop();
  return { title: { default: name, template: `%s | ${name}` }, description };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [shop, categories] = await Promise.all([getShop(), getCategories()]);
  return (
    <html lang="en" className={ubuntu.className}>
      <body className="w-full">
        <StoreProvider currency={shop.currency}>
          <NavBar shopName={shop.name} logo={shop.logo} />
          <main>{children}</main>
          <Footer shopName={shop.name} description={shop.description} categories={categories} />
        </StoreProvider>
      </body>
    </html>
  );
}
