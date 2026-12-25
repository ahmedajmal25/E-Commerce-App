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
  return {
    title: { default: `${name}: open your online shop today`, template: `%s | ${name}` },
    description: `Name your shop, add your products and start taking orders. Free for ${trial_days} days, no card needed.`,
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
