import { getTranslations } from "next-intl/server";
import { getPlatform } from "@/lib/api";
import type { Metadata } from "next";
import { Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import "./platform.css";

const body = Sofia_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-body" });
const display = Sofia_Sans_Extra_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: "800",
  variable: "--font-display",
});

export async function generateMetadata(): Promise<Metadata> {
  const { name, trial_days } = await getPlatform();
  const t = await getTranslations("platform.meta");
  return {
    title: { default: t("title", { name }), template: `%s | ${name}` },
    description: t("description", { days: trial_days }),
  };
}

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  // Dialogs are placed inside #platform to pick up its colors and fonts.
  return (
    <div id="platform" className={`platform ${body.variable} ${display.variable}`}>
      {children}
    </div>
  );
}
