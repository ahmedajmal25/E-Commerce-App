"use client";

import { useStore } from "@/components/store/StoreProvider";
import { chooseLanguage, LANGUAGES, type Language } from "@/lib/languages";
import { cn } from "@/lib/utils";
import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

const LanguagePicker = ({ className }: { className?: string }) => {
  const t = useTranslations("shop.shell");
  const { reload } = useStore();
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const change = (language: Language) => {
    chooseLanguage(language);
    startTransition(() => router.refresh());
    reload(); // Some of the cart's texts come from the API.
  };

  return (
    <label className={cn("inline-flex items-center gap-2", className)}>
      {pending && <span className="loading-bar" aria-hidden />}
      <Globe className="size-5 shrink-0" aria-hidden />
      <span className="sr-only">{t("language")}</span>
      <select
        value={locale}
        onChange={(event) => change(event.target.value as Language)}
        className="h-11 rounded-shop border border-edge bg-white px-2.5 text-base text-ink"
      >
        {Object.entries(LANGUAGES).map(([code, name]) => (
          <option key={code} value={code} lang={code}>{name}</option>
        ))}
      </select>
    </label>
  );
};

export default LanguagePicker;
