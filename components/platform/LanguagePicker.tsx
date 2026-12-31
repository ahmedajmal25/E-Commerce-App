"use client";

import { chooseLanguage, isLanguage, LANGUAGES } from "@/lib/languages";
import { useReady } from "@/lib/useReady";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

const LanguagePicker = ({ className = "" }: { className?: string }) => {
  const t = useTranslations("platform.common");
  const locale = useLocale();
  const router = useRouter();
  const ready = useReady();
  return (
    <select
      aria-label={t("language")}
      value={locale}
      disabled={!ready}
      onChange={(event) => {
        if (!isLanguage(event.target.value)) return;
        chooseLanguage(event.target.value);
        router.refresh();
      }}
      className={`dropdown min-h-11 cursor-pointer rounded-md border-[1.5px] border-(--edge) bg-white pl-3 text-(--ink) ${className}`}
    >
      {Object.entries(LANGUAGES).map(([code, name]) => (
        <option key={code} value={code}>{name}</option>
      ))}
    </select>
  );
};

export default LanguagePicker;
