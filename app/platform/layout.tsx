import { getTranslations } from "next-intl/server";
import { getPlatform } from "@/lib/api";
import type { Metadata } from "next";
import "./platform.css";

export async function generateMetadata(): Promise<Metadata> {
  const { name, trial_days } = await getPlatform();
  const t = await getTranslations("platform.meta");
  return {
    title: { default: t("title", { name }), template: `%s | ${name}` },
    description: t("description", { days: trial_days }),
  };
}

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  // Dialogs are placed inside #platform to pick up its colors.
  return (
    <div id="platform" className="platform">
      {children}
    </div>
  );
}
