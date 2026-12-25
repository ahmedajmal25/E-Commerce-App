import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Inter } from "next/font/google";
import "./globals.css";

// With its optical size, so that headings get the tighter letters drawn for them.
const inter = Inter({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--font-inter" });

// Colors and navigation belong to app/(shop)/layout.tsx and
// app/platform/layout.tsx, because the two look nothing alike.
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={await getLocale()} className={inter.variable}>
      <body className="w-full">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
