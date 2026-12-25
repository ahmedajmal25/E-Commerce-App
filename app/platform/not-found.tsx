import { useTranslations } from "next-intl";
import Link from "next/link";

export default function NotFound() {
  const t = useTranslations("platform.missing");
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="display text-6xl">{t("title")}</h1>
      <p className="mt-4">{t("text")}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/dashboard" className="btn btn-primary">{t("dashboard")}</Link>
        <Link href="/" className="btn btn-secondary">{t("front")}</Link>
      </div>
    </main>
  );
}
