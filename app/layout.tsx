import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import localFont from "next/font/local";
import "./globals.css";

// The files are part of the project, so that a build doesn't need Google. They have
// Inter's optical size, which gives headings the tighter letters drawn for them.
const inter = localFont({
  src: "./fonts/inter-latin-opsz-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
});

// Rarer letters such as ł and ő. Only fetched by pages that have them, and named first
// in the CSS because the font above ends in a stand-in that has every letter.
const interExtended = localFont({
  src: "./fonts/inter-latin-ext-opsz-normal.woff2",
  weight: "100 900",
  variable: "--font-inter-extended",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0, U+20, U+A0, U+100-130, U+132-148, U+14A-151, U+154-1C3, U+1C5-254, U+256-27B, U+27E-284, U+286-290, U+292-2A4, U+2A6-2BA, U+2BC-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-301, U+303-304, U+308-309, U+323, U+1D00, U+1D0D, U+1D1B, U+1D43, U+1D47-1D49, U+1D4D, U+1D4F-1D50, U+1D52, U+1D56-1D58, U+1D5B, U+1D62-1D65, U+1D9C, U+1DA0, U+1DBB, U+1DBF, U+1E00-1E9B, U+1E9D-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20AF, U+20B1-20B5, U+20B8-20BA, U+20BC-20BF, U+2113, U+2C7C, U+2C7F, U+A7FF",
    },
  ],
});

// Colors and navigation belong to app/(shop)/layout.tsx and
// app/platform/layout.tsx, because the two look nothing alike.
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={await getLocale()} className={`${inter.variable} ${interExtended.variable}`}>
      <body className="w-full">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
