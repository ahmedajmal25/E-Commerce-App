"use client";

import { useTranslations } from "next-intl";
import Button from "@/components/platform/ui/Button";

export default function PlatformError({ reset }: { reset: () => void }) {
  const t = useTranslations("platform.error");
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="display text-6xl">{t("title")}</h1>
      <p className="mt-4">
        {t("text")}
      </p>
      <Button className="mt-8" onClick={reset}>{t("retry")}</Button>
    </main>
  );
}
