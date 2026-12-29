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

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const [{ name }, t] = await Promise.all([getPlatform(), getTranslations("platform.meta")]);
  // Dialogs are placed inside #platform to pick up its colors.
  return (
    <div id="platform" className="platform">
      {process.env.DEMO === "true" && (
        <p className="bg-[#d5f5e5] px-4 py-2 text-center text-[0.9375rem] font-medium">{t("demo", { name })}</p>
      )}
      {children}
    </div>
  );
}
