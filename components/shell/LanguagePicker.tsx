"use client";

import { chooseLanguage, LANGUAGES, type Language } from "@/lib/languages";
import { useReady } from "@/lib/useReady";
import { cn } from "@/lib/utils";
import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

const LanguagePicker = ({ className }: { className?: string }) => {
  const t = useTranslations("shop.shell");
  const locale = useLocale();
  const ready = useReady();

  // A full reload: refreshing in place sometimes left the old language on screen,
  // and everything the API words has to be fetched again anyway.
  const change = (language: Language) => {
    chooseLanguage(language);
    window.location.reload();
  };

  return (
    <label className={cn("inline-flex items-center gap-2", className)}>
      <Globe className="size-5 shrink-0" aria-hidden />
      <span className="sr-only">{t("language")}</span>
      <select
        value={locale}
        disabled={!ready}
        onChange={(event) => change(event.target.value as Language)}
        className="dropdown h-11 rounded-shop border border-edge bg-white pl-3 text-base text-ink"
      >
        {Object.entries(LANGUAGES).map(([code, name]) => (
          <option key={code} value={code} lang={code}>{name}</option>
        ))}
      </select>
    </label>
  );
};

export default LanguagePicker;
